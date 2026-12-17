// The parts shop in the world room (M10, design notes 1.8): a driver stopped at the garage buys,
// fits and removes parts; the server checks the place, the rules and the money (rule 16), keeps
// what each player owns, syncs it, and tells driving how their vehicle drives now. It also syncs
// which drivers are inside the garage (only at its door, and only while connected and still
// there), so their crew sees the garage with them. It also runs each van's condition (fuel,
// tyres, brakes, engine heat) from the pedals and the motion, syncs it, and retunes the van when
// it drives worse. Stopped at the fuel station a driver fills up (the bus pays); in the garage
// they repair tyres, brakes or the engine (they pay).
// shortcut: skills don't lower wear online yet; read them once the server keeps them (M15).
import { MapSchema, t } from '@colyseus/schema';
import {
  applyPartRequest,
  busAccount,
  fuelPurchaseRequested,
  parseRepairRequest,
  refuel,
  refuelQuote,
  repair,
  repairPrice,
  CONDITION_STATE_FIELD,
  conditionFactors,
  ConditionState,
  freshCondition,
  NO_PARTS,
  parseGarageVisit,
  parsePartRequest,
  partPrice,
  PARTS_STATE_FIELD,
  PartsState,
  PERFECT,
  playerAccount,
  sameFactors,
  specWithCondition,
  stepCondition,
  purchaseRequested,
  specWithParts,
  UPKEEP_MESSAGES,
  vehicleTuned,
  writeCondition,
  writeParts,
  type AccountId,
  type CarSetup,
  type ConditionConfig,
  type ConditionFactors,
  type MoveCommand,
  type VehicleCondition,
  type EventBus,
  type GroundPoint,
  type PartRefusal,
  type ServiceRefusal,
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
  readonly condition: ConditionConfig;
  /** The fuel station door, how close and how slow a vehicle must be. Unit: meters, km/h. */
  readonly station: {
    readonly door: GroundPoint;
    readonly radius: number;
    readonly stopSpeedKmh: number;
  };
}

const KMH_PER_MS = 3.6;

/** Sideways speed of a player's vehicle, from its synced velocity and rotation. Unit: m/s. */
export function lateralSpeed(p: {
  vx: number;
  vz: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
}): number {
  // The body's +X axis (its right) in the world, seen from above
  const rightX = 1 - 2 * (p.qy * p.qy + p.qz * p.qz);
  const rightZ = 2 * (p.qx * p.qz - p.qw * p.qy);
  const length = Math.hypot(rightX, rightZ) || 1;
  return Math.abs((p.vx * rightX + p.vz * rightZ) / length);
}

interface Wear {
  readonly condition: VehicleCondition;
  factors: ConditionFactors;
  command: MoveCommand | undefined;
}

export function createUpkeepFeature(deps: UpkeepFeatureDependencies): WorldFeature {
  const { events, setup, vehicle, garage, station, condition: cfg } = deps;
  // What each player owns for this vehicle (one for everyone now; key it by car too when players
  // can own several).
  // shortcut: kept in memory like the ledger, lost on restart; store with accounts (M15).
  const partsOf = new Map<AccountId, VehicleParts>();
  /** Players with a payment under way: nothing else may change their parts meanwhile. */
  const paying = new Set<AccountId>();

  return {
    id: 'upkeep',
    stateFields: {
      [PARTS_STATE_FIELD]: t.map(PartsState),
      [CONDITION_STATE_FIELD]: t.map(ConditionState),
    },
    create(room) {
      const synced = room.state[PARTS_STATE_FIELD] as MapSchema<PartsState>;
      /** What each session's vehicle was last given. */
      const applied = new Map<string, VehicleParts>();
      const conditions = room.state[CONDITION_STATE_FIELD] as MapSchema<ConditionState>;
      const wearOf = new Map<string, Wear>();
      const [doorX, doorZ] = garage.door;
      const atDoor = (player: { x: number; z: number }): boolean =>
        Math.hypot(player.x - doorX, player.z - doorZ) <= garage.radius;

      const handleGarage = (sessionId: string, payload: unknown): void => {
        const inside = parseGarageVisit(payload);
        const player = room.players.get(sessionId);
        const state = synced.get(sessionId);
        if (inside === undefined || !player?.hasVehicle || !state) return;
        state.inGarage = inside && atDoor(player);
      };

      const handlePart = (sessionId: string, payload: unknown): void => {
        const request = parsePartRequest(payload);
        const player = room.players.get(sessionId);
        if (!request || !player?.hasVehicle) return;
        const refuse = (reason: PartRefusal): void =>
          room.send(sessionId, UPKEEP_MESSAGES.partRefused, { reason });
        if (!atDoor(player)) return refuse('notAtGarage');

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

      const refuseService = (sessionId: string, reason: ServiceRefusal): void =>
        room.send(sessionId, UPKEEP_MESSAGES.serviceRefused, { reason });

      /** Takes the money (paying blocks a second request meanwhile), then does the service. */
      const service = (
        sessionId: string,
        account: AccountId,
        price: number,
        ask: (done: (result: 'paid' | 'noMoney' | 'failed') => void) => void,
        apply: () => void,
      ): void => {
        if (price <= 0) return refuseService(sessionId, 'nothingToDo');
        if (paying.has(account)) return refuseService(sessionId, 'busy');
        paying.add(account);
        ask((result) => {
          paying.delete(account);
          if (result === 'paid') apply();
          else refuseService(sessionId, result);
        });
      };

      const handleRefuel = (sessionId: string): void => {
        const player = room.players.get(sessionId);
        const wear = wearOf.get(sessionId);
        if (!player?.hasVehicle || !wear) return;
        const [doorX, doorZ] = station.door;
        const near = Math.hypot(player.x - doorX, player.z - doorZ) <= station.radius;
        const stopped = Math.hypot(player.vx, player.vz) * KMH_PER_MS <= station.stopSpeedKmh;
        if (!near || !stopped) return refuseService(sessionId, 'notAtStation');
        const { price, liters } = refuelQuote(wear.condition, cfg);
        const bus = busAccount(sessionId);
        service(
          sessionId,
          bus,
          price,
          (done) =>
            events.emit(fuelPurchaseRequested, {
              roomId: room.roomId,
              bus,
              amount: price,
              ref: `fuel ${liters.toFixed(1)} L`,
              done,
            }),
          () => refuel(wear.condition, cfg),
        );
      };

      const handleRepair = (sessionId: string, payload: unknown): void => {
        const kind = parseRepairRequest(payload);
        const player = room.players.get(sessionId);
        const wear = wearOf.get(sessionId);
        if (!kind || !player?.hasVehicle || !wear) return;
        if (!synced.get(sessionId)?.inGarage) return refuseService(sessionId, 'notInGarage');
        const account = playerAccount(player.name);
        const price = repairPrice(wear.condition, kind, cfg);
        service(
          sessionId,
          account,
          price,
          (done) =>
            events.emit(purchaseRequested, {
              account,
              amount: price,
              ref: `repair ${vehicle.id}/${kind}`,
              done,
            }),
          () => repair(wear.condition, kind, cfg),
        );
      };

      return {
        messages: {
          [UPKEEP_MESSAGES.part]: handlePart,
          [UPKEEP_MESSAGES.garage]: handleGarage,
          [UPKEEP_MESSAGES.refuel]: handleRefuel,
          [UPKEEP_MESSAGES.repair]: handleRepair,
        },
        adjustCommands(commands) {
          for (const [sessionId, command] of commands) {
            const wear = wearOf.get(sessionId);
            if (wear) wear.command = command;
          }
        },
        step(dtSeconds) {
          for (const [sessionId, player] of room.players) {
            if (!player.hasVehicle) continue;
            // A driver who dropped or left the door (a stale client) is outside again
            const visit = synced.get(sessionId);
            if (visit?.inGarage && (!player.connected || !atDoor(player))) visit.inGarage = false;

            let wear = wearOf.get(sessionId);
            if (!wear) {
              wear = { condition: freshCondition(cfg), factors: PERFECT, command: undefined };
              wearOf.set(sessionId, wear);
              conditions.set(sessionId, new ConditionState());
            }
            const pedal = wear.command?.throttle ?? 0;
            // Parked inside the garage: nothing wears
            if (!visit?.inGarage) {
              stepCondition(
                wear.condition,
                {
                  dtSeconds,
                  speedMs: Math.hypot(player.vx, player.vz),
                  throttle: Math.max(0, pedal),
                  brake: Math.max(0, -pedal),
                  slip: lateralSpeed(player) / cfg.skidFullMs,
                },
                cfg,
              );
            }
            const factors = conditionFactors(wear.condition, cfg);
            writeCondition(
              conditions.get(sessionId)!,
              wear.condition,
              factors,
              cfg.fuel.tankLiters,
            );

            const parts = partsOf.get(playerAccount(player.name)) ?? NO_PARTS;
            if (applied.get(sessionId) === parts && sameFactors(factors, wear.factors)) continue;
            wear.factors = factors;
            applied.set(sessionId, parts);
            let state = synced.get(sessionId);
            if (!state) synced.set(sessionId, (state = new PartsState()));
            writeParts(state, parts);
            events.emit(vehicleTuned, {
              roomId: room.roomId,
              sessionId,
              spec: specWithCondition(specWithParts(vehicle, setup, parts), factors),
            });
          }
        },
        playerLeft(sessionId) {
          applied.delete(sessionId);
          synced.delete(sessionId);
          wearOf.delete(sessionId);
          conditions.delete(sessionId);
        },
      };
    },
  };
}
