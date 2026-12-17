// Organism: the player's vehicle parts. Online, the server owns them: requests go to it and the
// synced state comes back. Offline there is no money, so every part is free to try, by the same
// rules, until the page closes. Either way it says how the vehicle drives now
// (tune, which adds the vehicle's condition) and what the garage shows (partsShopChanged).
//   vehicleSpawned / roomJoined / connectionStatusChanged / walletChanged / partRequested → in
//   tune / partsShopChanged / partRefused / messageToServer                              → out
import {
  applyPartRequest,
  connectionStatusChanged,
  messageFromServer,
  messageToServer,
  NO_PARTS,
  parsePartRefusal,
  partRefused,
  partRequested,
  PARTS_STATE_FIELD,
  partsShopChanged,
  partsShopView,
  readParts,
  roomJoined,
  specWithParts,
  UPKEEP_MESSAGES,
  vehicleSpawned,
  walletChanged,
  type CarSetup,
  type EventBus,
  type PartsState,
  type VehicleParts,
  type VehicleSpec,
  type VehicleStats,
} from '@taxibe/shared';

/** The part of the room state this reads (synced by Colyseus). */
interface UpkeepRoomState {
  readonly [PARTS_STATE_FIELD]?: { get(sessionId: string): PartsState | undefined };
}

export interface PartsShop {
  /** Call once per rendered frame. */
  frame(): void;
  dispose(): void;
}

export interface PartsShopOptions {
  readonly events: EventBus;
  /** Parts and levels of a car, if it has any. */
  readonly setupOf: (vehicleId: string) => CarSetup | undefined;
  /** The player's vehicle without parts, once it has spawned. */
  readonly baseSpec: () => VehicleSpec | undefined;
  readonly stats: (spec: VehicleSpec) => VehicleStats;
  /** The vehicle with its parts (the condition is added on top). */
  readonly tune: (spec: VehicleSpec) => void;
}

export function createPartsShop(o: PartsShopOptions): PartsShop {
  const { events } = o;
  let room: { readonly sessionId: string; readonly state: UpkeepRoomState } | undefined;
  let balance = 0;
  let trial: VehicleParts = NO_PARTS;
  let current: VehicleParts = NO_PARTS;
  /** The synced strings `current` was read from. */
  let syncedKey = '';
  let changed = false;

  const readSynced = (): void => {
    if (!room) return;
    const state = room.state[PARTS_STATE_FIELD]?.get(room.sessionId);
    const key = state ? `${state.owned}|${state.fitted}` : '';
    if (key === syncedKey) return;
    syncedKey = key;
    current = state ? readParts(state) : NO_PARTS;
    changed = true;
  };

  const offs = [
    events.on(vehicleSpawned, () => (changed = true)),
    events.on(roomJoined, (joined) => {
      room = { sessionId: joined.sessionId, state: joined.state as UpkeepRoomState };
      balance = 0;
      syncedKey = '';
      current = NO_PARTS;
      changed = true;
    }),
    events.on(connectionStatusChanged, ({ status }) => {
      if (!room || (status !== 'offline' && status !== 'failed')) return;
      room = undefined;
      current = trial;
      changed = true;
    }),
    events.on(walletChanged, (wallet) => {
      if (wallet.balance === balance) return;
      balance = wallet.balance;
      changed = true;
    }),
    events.on(partRequested, (request) => {
      if (room) {
        events.emit(messageToServer, { type: UPKEEP_MESSAGES.part, payload: request });
        return;
      }
      const base = o.baseSpec();
      const setup = base && o.setupOf(base.id);
      if (!setup) return;
      const next = applyPartRequest(setup, trial, request);
      if (typeof next === 'string') {
        events.emit(partRefused, { reason: next });
        return;
      }
      trial = current = next;
      changed = true;
    }),
    events.on(messageFromServer, ({ type, payload }) => {
      const reason = type === UPKEEP_MESSAGES.partRefused ? parsePartRefusal(payload) : undefined;
      if (reason) events.emit(partRefused, { reason });
    }),
  ];

  return {
    frame() {
      readSynced();
      const base = o.baseSpec();
      if (!changed || !base) return;
      changed = false;
      const setup = o.setupOf(base.id) ?? { vehicle: base.id, tiers: [], parts: [] };
      o.tune(specWithParts(base, setup, current));
      events.emit(
        partsShopChanged,
        partsShopView(base, setup, current, room ? balance : undefined, o.stats),
      );
    },
    dispose() {
      for (const off of offs) off();
    },
  };
}
