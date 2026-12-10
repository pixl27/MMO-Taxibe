// The passengers the server syncs into the world room: reads them from the joined room's state
// and reports them once per frame (passengersRendered), for whatever draws them (the 2D sandbox
// now, the 3D city later).
//   roomJoined / connectionStatusChanged → in
//   passengersRendered                   → out
import {
  connectionStatusChanged,
  PASSENGERS_STATE_FIELD,
  PHASE_CODES,
  roomJoined,
  type EventBus,
  type PassengerState,
} from '@taxibe/shared';
import { passengersRendered, type BusLoad, type WaitingPassengerView } from '../events.ts';

/** The part of the room state this reads (synced by Colyseus). */
interface PassengerRoomState {
  readonly [PASSENGERS_STATE_FIELD]?: {
    forEach(callback: (passenger: PassengerState, id: string) => void): void;
  };
}

export interface SyncedPassengers {
  /** Call once per rendered frame. */
  frame(): void;
  dispose(): void;
}

export function createSyncedPassengers(events: EventBus): SyncedPassengers {
  let state: PassengerRoomState | undefined;
  const waiting: WaitingPassengerView[] = [];
  const loads = new Map<string, BusLoad>();
  const rendered = { waiting: waiting as readonly WaitingPassengerView[], buses: loads };

  const offJoined = events.on(roomJoined, (room) => {
    state = room.state as PassengerRoomState;
  });
  const offStatus = events.on(connectionStatusChanged, ({ status }) => {
    if (status === 'offline' || status === 'failed') state = undefined;
  });

  return {
    frame() {
      const passengers = state?.[PASSENGERS_STATE_FIELD];
      if (!passengers) return;
      let count = 0;
      for (const load of loads.values()) {
        load.riders = 0;
        load.unpaid = 0;
        load.stopRequested = false;
      }
      passengers.forEach((p, id) => {
        if (p.phase === PHASE_CODES.waiting) {
          const view = (waiting[count] ??= { id: '', variantId: '', x: 0, z: 0 });
          view.id = id;
          view.variantId = p.variantId;
          view.x = p.x;
          view.z = p.z;
          count++;
          return;
        }
        let load = loads.get(p.busId);
        if (!load) loads.set(p.busId, (load = { riders: 0, unpaid: 0, stopRequested: false }));
        load.riders++;
        if (!p.paid) load.unpaid++;
        if (p.stopRequested) load.stopRequested = true;
      });
      waiting.length = count;
      for (const [busId, load] of loads) if (load.riders === 0) loads.delete(busId);
      events.emit(passengersRendered, rendered);
    },
    dispose() {
      offJoined();
      offStatus();
    },
  };
}
