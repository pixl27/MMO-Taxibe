// Organism: the circles of the city that take the vehicle somewhere else (the speed road, and
// back). Stopping in one offers the trip (the UI shows it and asks to go); going places the
// vehicle at the arrival, or online asks the server, which places it.
//   vehicleTelemetry / travelRequested → in        travelOffered / messageToServer → out
import {
  createDoorWatch,
  messageToServer,
  TRAVEL_MESSAGE,
  travelOffered,
  travelRequested,
  vehicleTelemetry,
  type CityConfig,
  type CityPortal,
  type EventBus,
} from '@taxibe/shared';

export interface TravelOptions {
  readonly events: EventBus;
  readonly portals: readonly CityPortal[];
  readonly doors: CityConfig['testCity']['doors'];
  /** Places the player's vehicle; false when the server drives it (online). */
  readonly place: (arrival: CityPortal['arrival']) => boolean;
}

/** Returns a function that stops it. */
export function createTravel(o: TravelOptions): () => void {
  const watches = o.portals.map((portal) => ({
    portal,
    watch: createDoorWatch(portal.door, o.doors),
  }));
  const offs = [
    o.events.on(vehicleTelemetry, ({ position, speedKmh }) => {
      for (const { portal, watch } of watches) {
        const change = watch.update(position, speedKmh);
        if (change) {
          o.events.emit(travelOffered, { to: change === 'entered' ? portal.to : undefined });
        }
      }
    }),
    o.events.on(travelRequested, () => {
      const portal = watches.find(({ watch }) => watch.inside)?.portal;
      if (portal && !o.place(portal.arrival)) {
        o.events.emit(messageToServer, { type: TRAVEL_MESSAGE, payload: portal.id });
      }
    }),
  ];
  return () => {
    for (const off of offs) off();
  };
}
