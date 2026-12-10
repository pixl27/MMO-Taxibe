// Passengers (M7), client part: reads the passengers the server syncs into the world room and
// reports them once per frame, for whatever draws them (the 2D sandbox now, 3D with M3 later).
//   roomJoined / connectionStatusChanged → in
//   passengersRendered                   → out
import {
  connectionStatusChanged,
  PASSENGERS_STATE_FIELD,
  PHASE_CODES,
  roomJoined,
  type PassengerState,
} from '@taxibe/shared';
import { defineClientModule, type ClientContext, type ClientModule } from '../core/index.ts';
import { passengersRendered, type BusLoad, type WaitingPassengerView } from './events.ts';

/** The part of the room state this module reads (synced by Colyseus). */
interface PassengerRoomState {
  readonly [PASSENGERS_STATE_FIELD]?: {
    forEach(callback: (passenger: PassengerState, id: string) => void): void;
  };
}

export function createPassengersModule(): ClientModule {
  let context: ClientContext | undefined;
  let state: PassengerRoomState | undefined;
  const waiting: WaitingPassengerView[] = [];
  const loads = new Map<string, BusLoad>();
  const rendered = { waiting: waiting as readonly WaitingPassengerView[], buses: loads };

  return defineClientModule({
    id: 'passengers',
    dependsOn: ['networking'],
    init(ctx) {
      context = ctx;
      ctx.events.on(roomJoined, (room) => {
        state = room.state as PassengerRoomState;
      });
      ctx.events.on(connectionStatusChanged, ({ status }) => {
        if (status === 'offline' || status === 'failed') state = undefined;
      });
    },
    frame() {
      const passengers = state?.[PASSENGERS_STATE_FIELD];
      if (!context || !passengers) return;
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
      context.events.emit(passengersRendered, rendered);
    },
  });
}

export default createPassengersModule();
