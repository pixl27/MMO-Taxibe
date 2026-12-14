// Organism: garage visits across the network. Online, the driver tells the server when they go
// into the garage or come out; a player riding in a bus (its receveur) sees the garage while that
// bus's driver is inside (the server's `vehicleParts` state says so).
//   roomJoined / connectionStatusChanged / ridingChanged / garageChanged → in
//   messageToServer / garageWatched                                     → out
import {
  connectionStatusChanged,
  garageChanged,
  garageWatched,
  messageToServer,
  PARTS_STATE_FIELD,
  ridingChanged,
  roomJoined,
  UPKEEP_MESSAGES,
  type EventBus,
} from '@taxibe/shared';

/** The part of the room state this reads (synced by Colyseus). */
interface GarageRoomState {
  readonly [PARTS_STATE_FIELD]?: {
    get(sessionId: string): { readonly inGarage: boolean } | undefined;
  };
}

export interface GarageSync {
  /** The driver's session id of the bus the player rides in ('' while not riding). */
  ridden(): string;
  /** Call once per rendered frame. */
  frame(): void;
  dispose(): void;
}

export function createGarageSync(events: EventBus): GarageSync {
  let state: GarageRoomState | undefined;
  /** The bus ridden in ('' while driving or not seated). */
  let busId = '';
  let watching = false;

  const watch = (value: boolean): void => {
    if (watching === value) return;
    watching = value;
    events.emit(garageWatched, value);
  };

  const offs = [
    events.on(roomJoined, (room) => {
      state = room.state as GarageRoomState;
    }),
    events.on(connectionStatusChanged, ({ status }) => {
      if (status !== 'offline' && status !== 'failed') return;
      state = undefined;
      watch(false);
    }),
    events.on(ridingChanged, (ride) => {
      busId = ride?.busId ?? '';
    }),
    events.on(garageChanged, (inside) => {
      if (state)
        events.emit(messageToServer, { type: UPKEEP_MESSAGES.garage, payload: { inside } });
    }),
  ];

  return {
    ridden: () => busId,
    frame() {
      if (!state) return;
      watch(busId !== '' && state[PARTS_STATE_FIELD]?.get(busId)?.inGarage === true);
    },
    dispose() {
      for (const off of offs) off();
      watch(false);
    },
  };
}
