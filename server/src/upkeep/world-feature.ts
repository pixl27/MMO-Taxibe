// The parts shop in the world room (M10, design notes 1.8): a driver stopped at the garage buys,
// fits and removes parts; the server checks the place, the rules and the money (rule 16), keeps
// what each player owns, syncs it, and tells driving how their vehicle drives now.
import { MapSchema, t } from '@colyseus/schema';
import {
  applyPartRequest,
  NO_PARTS,
  parsePartRequest,
  partPrice,
  PARTS_STATE_FIELD,
  PartsState,
  playerAccount,
  purchaseRequested,
  specWithParts,
  UPKEEP_MESSAGES,
  vehicleTuned,
  writeParts,
  type AccountId,
  type CarSetup,
  type EventBus,
  type GroundPoint,
  type PartRefusal,
  type VehicleParts,
  type VehicleSpec,
} from '@taxibe/shared';
import type { WorldFeature } from '../networking/index.ts';

export interface UpkeepFeatureDependencies {
  readonly events: EventBus;
  /** The vehicle every driver has, without parts. */
  readonly vehicle: VehicleSpec;
  /** Its parts and levels. */
  readonly setup: CarSetup;
  /** The garage door and how close a vehicle must be. Unit: meters. */
  readonly garage: { readonly door: GroundPoint; readonly radius: number };
}

export function createUpkeepFeature(deps: UpkeepFeatureDependencies): WorldFeature {
  const { events, setup, vehicle, garage } = deps;
  // What each player owns for this vehicle (one for everyone now; key it by car too when players
  // can own several).
  // shortcut: kept in memory like the ledger, lost on restart; store with accounts (M15).
  const partsOf = new Map<AccountId, VehicleParts>();
  /** Players with a payment under way: nothing else may change their parts meanwhile. */
  const paying = new Set<AccountId>();

  return {
    id: 'upkeep',
    stateFields: { [PARTS_STATE_FIELD]: t.map(PartsState) },
    create(room) {
      const synced = room.state[PARTS_STATE_FIELD] as MapSchema<PartsState>;
      /** What each session's vehicle was last given. */
      const applied = new Map<string, VehicleParts>();

      const handlePart = (sessionId: string, payload: unknown): void => {
        const request = parsePartRequest(payload);
        const player = room.players.get(sessionId);
        if (!request || !player?.hasVehicle) return;
        const refuse = (reason: PartRefusal): void =>
          room.send(sessionId, UPKEEP_MESSAGES.partRefused, { reason });
        const [x, z] = garage.door;
        if (Math.hypot(player.x - x, player.z - z) > garage.radius) return refuse('notAtGarage');

        const account = playerAccount(player.name);
        if (paying.has(account)) return refuse('busy');
        const next = applyPartRequest(setup, partsOf.get(account) ?? NO_PARTS, request);
        if (typeof next === 'string') return refuse(next);
        if (request.action !== 'buy') {
          partsOf.set(account, next);
          return;
        }
        const price = partPrice(setup, request.partId, request.level);
        if (price === undefined) return refuse('unknown');
        paying.add(account);
        events.emit(purchaseRequested, {
          account,
          amount: price,
          ref: `part ${vehicle.id}/${request.partId}:${request.level}`,
          done(result) {
            paying.delete(account);
            if (result === 'paid') partsOf.set(account, next);
            else refuse(result);
          },
        });
      };

      return {
        messages: { [UPKEEP_MESSAGES.part]: handlePart },
        step() {
          for (const [sessionId, player] of room.players) {
            if (!player.hasVehicle) continue;
            const parts = partsOf.get(playerAccount(player.name)) ?? NO_PARTS;
            if (applied.get(sessionId) === parts) continue;
            applied.set(sessionId, parts);
            let state = synced.get(sessionId);
            if (!state) synced.set(sessionId, (state = new PartsState()));
            writeParts(state, parts);
            events.emit(vehicleTuned, {
              roomId: room.roomId,
              sessionId,
              spec: specWithParts(vehicle, setup, parts),
            });
          }
        },
        playerLeft(sessionId) {
          applied.delete(sessionId);
          synced.delete(sessionId);
        },
      };
    },
  };
}
