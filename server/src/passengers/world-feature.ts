// Passengers in the world room: runs the shared simulation each server step with the room's
// players as stand-in buses (until driving and crews add real buses), mirrors passengers into
// the synced state, and turns what happened into server events. A bus carries as many riders as
// its vehicle's interior has places (the vehicle comes from the crews' synced buses).
import { MapSchema, t } from '@colyseus/schema';
import {
  BUSES_STATE_FIELD,
  busEmptied,
  createPassengerSimulation,
  passengerAlighted,
  passengerBoarded,
  passengerFarePaid,
  passengerGaveUp,
  passengerPaid,
  passengerRefunded,
  PASSENGERS_STATE_FIELD,
  PassengerState,
  passengerStopRequested,
  PHASE_CODES,
  type EventBus,
  type PassengerEvent,
  type PassengerNpcConfig,
  type RoutePath,
  type SimBus,
} from '@taxibe/shared';
import type { WorldFeature, WorldFeatureContext } from '../networking/index.ts';

export interface PassengersFeatureDependencies {
  readonly config: PassengerNpcConfig;
  readonly routes: ReadonlyMap<string, RoutePath>;
  /** Route every stand-in bus serves (a key of `routes`). */
  readonly variantId: string;
  /** The line's flat fare on that route. Unit: whole ariary. */
  readonly fare: number;
  /**
   * How many riders a bus of this vehicle type carries (its interior's places). Called with
   * undefined when the bus's vehicle isn't known (no crews module).
   */
  readonly capacityOf: (vehicleId: string | undefined) => number;
  /** False at night (design notes 1.5): nobody waits or boards. */
  readonly serviceOpen: () => boolean;
  readonly events: EventBus;
}

/** Stand-in buses: every player, serving the configured variant. Speed from the last step. */
function createStandInBuses(
  context: WorldFeatureContext,
  capacityOf: PassengersFeatureDependencies['capacityOf'],
  variantId: string,
) {
  const crewBuses = context.state[BUSES_STATE_FIELD] as
    { get(busId: string): { readonly vehicleId: string } | undefined } | undefined;
  const last = new Map<string, { x: number; z: number }>();
  const buses: SimBus[] = [];
  return {
    read(dtSeconds: number): readonly SimBus[] {
      buses.length = 0;
      for (const [id, player] of context.players) {
        // Riders (e.g. a receveur) aren't buses
        if (!player.hasVehicle) continue;
        const before = last.get(id);
        const moved = before ? Math.hypot(player.x - before.x, player.z - before.z) : 0;
        buses.push({
          id,
          variantId,
          x: player.x,
          z: player.z,
          speedMetersPerSecond: dtSeconds > 0 ? moved / dtSeconds : 0,
          capacity: capacityOf(crewBuses?.get(id)?.vehicleId),
          // A bus whose driver dropped is stopped, waiting for them: nobody boards it
          boarding: player.connected,
        });
        last.set(id, { x: player.x, z: player.z });
      }
      for (const id of last.keys()) if (!context.players.has(id)) last.delete(id);
      return buses;
    },
  };
}

export function createPassengersFeature(deps: PassengersFeatureDependencies): WorldFeature {
  const { config, routes, events } = deps;

  return {
    id: 'passengers',
    stateFields: { [PASSENGERS_STATE_FIELD]: t.map(PassengerState) },
    create(context) {
      const simulation = createPassengerSimulation({ config, routes, rng: context.rng });
      const synced = context.state[PASSENGERS_STATE_FIELD] as MapSchema<PassengerState>;
      const buses = createStandInBuses(context, deps.capacityOf, deps.variantId);
      const { roomId } = context;

      function emit(event: PassengerEvent): void {
        const ref = { roomId, passengerId: event.passengerId };
        switch (event.type) {
          case 'boarded':
            events.emit(passengerBoarded, { ...ref, busId: event.busId, fare: deps.fare });
            break;
          case 'stopRequested':
            events.emit(passengerStopRequested, { ...ref, busId: event.busId });
            break;
          case 'alighted':
            events.emit(passengerAlighted, {
              ...ref,
              busId: event.busId,
              paid: event.paid,
              reason: event.reason,
            });
            break;
          case 'gaveUp':
            events.emit(passengerGaveUp, { ...ref, reason: event.reason });
            break;
          case 'spawned':
            break;
        }
      }

      /** Copies the simulation into the synced map; unchanged values cost no bandwidth. */
      function sync(): void {
        for (const id of synced.keys()) if (!simulation.passengers.has(id)) synced.delete(id);
        for (const [id, p] of simulation.passengers) {
          let view = synced.get(id);
          if (!view) {
            view = new PassengerState();
            view.variantId = p.variantId;
            view.x = p.x;
            view.z = p.z;
            synced.set(id, view);
          }
          view.phase = PHASE_CODES[p.phase];
          view.busId = p.busId;
          view.place = p.place;
          view.paid = p.paid;
          view.stopRequested = p.stopRequested;
        }
      }

      const stopPaid = events.on(passengerFarePaid, (ref) => {
        if (ref.roomId !== roomId || !simulation.markPaid(ref.passengerId)) return;
        sync();
        const busId = simulation.passengers.get(ref.passengerId)?.busId ?? '';
        events.emit(passengerPaid, { ...ref, busId, fare: deps.fare });
      });

      // Crews empty a bus whose crew stayed offline (design notes 1.6): paid riders get their fare back
      const stopEmptied = events.on(busEmptied, ({ roomId: emptiedRoom, busId }) => {
        if (emptiedRoom !== roomId) return;
        for (const event of simulation.emptyBus(busId)) {
          emit(event);
          if (event.type === 'alighted' && event.paid) {
            events.emit(passengerRefunded, {
              roomId,
              passengerId: event.passengerId,
              busId,
              fare: deps.fare,
            });
          }
        }
        sync();
      });

      return {
        step(dtSeconds) {
          simulation.setServiceOpen(deps.serviceOpen());
          for (const event of simulation.step(dtSeconds, buses.read(dtSeconds))) emit(event);
          sync();
        },
        dispose() {
          stopPaid();
          stopEmptied();
        },
      };
    },
  };
}
