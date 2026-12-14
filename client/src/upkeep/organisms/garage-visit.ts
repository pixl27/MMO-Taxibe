// Organism: going in and out of the garage. Stopping at its door says so (the UI offers to go
// in); going in builds the interior level and shows it instead of the city, with the real vehicle
// held parked at the door (where the server checks it is); leaving drops the level and gives the
// controls back. A rider whose driver is inside (garageWatched) sees the same level with their
// bus, without the shop and without touching any controls.
//   cityOpened / vehicleTelemetry / garageEnterRequested / garageLeaveRequested /
//   garageWatched / skinApplied / otherSkinApplied                              → in
//   garageDoorChanged / garageChanged / driveInputBlocked                      → out
import type { Object3D } from 'three';
import {
  cityOpened,
  createDoorWatch,
  driveInputBlocked,
  garageChanged,
  garageDoorChanged,
  garageEnterRequested,
  garageLeaveRequested,
  garageLook,
  garageSectionShown,
  garageWatched,
  otherSkinApplied,
  skinApplied,
  vehicleTelemetry,
  type CityConfig,
  type DoorWatch,
  type EventBus,
} from '@taxibe/shared';
import type { RenderWorld } from '../../render/index.ts';
import type { GarageInterior } from './garage-interior.ts';

export interface GarageVisitOptions {
  readonly events: EventBus;
  readonly doors: CityConfig['testCity']['doors'];
  readonly render: Pick<RenderWorld, 'setView'>;
  readonly openInterior: () => GarageInterior;
  /** The player's visible vehicle. */
  readonly vehicle: () => Object3D | undefined;
  /** The visible vehicle the player rides in, if they ride. */
  readonly ridden: () => Object3D | undefined;
}

/** Returns a function that stops it (and leaves the garage). */
export function createGarageVisit(o: GarageVisitOptions): () => void {
  const { events } = o;
  let door: DoorWatch | undefined;
  let interior: GarageInterior | undefined;
  /** The interior is open for the bus the player rides in, not for their own vehicle. */
  let watching = false;

  const drop = (): void => {
    o.render.setView(undefined);
    interior?.dispose();
    interior = undefined;
  };
  const close = (): void => {
    if (!interior || watching) return;
    drop();
    events.emit(driveInputBlocked, false);
    events.emit(garageChanged, false);
  };
  const watch = (inside: boolean): void => {
    if (inside) {
      const bus = o.ridden();
      if (interior || !bus) return;
      interior = o.openInterior();
      interior.setVehicle(bus);
      o.render.setView(interior);
      watching = true;
    } else if (watching) {
      drop();
      watching = false;
    }
  };

  const offs = [
    events.on(cityOpened, ({ layout }) => {
      door = createDoorWatch(layout.places.garage.door, o.doors);
    }),
    events.on(vehicleTelemetry, ({ position, speedKmh }) => {
      const change = door?.update(position, speedKmh);
      if (change) events.emit(garageDoorChanged, change === 'entered');
    }),
    events.on(garageEnterRequested, () => {
      const vehicle = o.vehicle();
      if (interior || !vehicle || !door?.inside) {
        // Nothing to open: say where the player is, so the UI doesn't wait
        events.emit(garageChanged, interior !== undefined && !watching);
        return;
      }
      interior = o.openInterior();
      interior.setVehicle(vehicle);
      o.render.setView(interior);
      events.emit(driveInputBlocked, true);
      events.emit(garageChanged, true);
    }),
    events.on(garageLeaveRequested, close),
    events.on(garageSectionShown, (section) => interior?.show(section)),
    events.on(garageLook, ({ dx, dy }) => interior?.look(dx, dy)),
    events.on(garageWatched, watch),
    events.on(skinApplied, () => {
      const vehicle = o.vehicle();
      if (vehicle && !watching) interior?.setVehicle(vehicle);
    }),
    // The driver repainted the bus: show it as it looks now
    events.on(otherSkinApplied, () => {
      const bus = o.ridden();
      if (bus && watching) interior?.setVehicle(bus);
    }),
  ];
  return () => {
    close();
    watch(false);
    for (const off of offs) off();
  };
}
