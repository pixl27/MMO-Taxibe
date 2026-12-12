// Organism: going in and out of the garage. Stopping at its door says so (the UI offers to go
// in); going in builds the interior level and shows it instead of the city, with the real vehicle
// held parked at the door (where the server checks it is); leaving drops the level and gives the
// controls back.
//   cityOpened / vehicleTelemetry / garageEnterRequested / garageLeaveRequested → in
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
}

/** Returns a function that stops it (and leaves the garage). */
export function createGarageVisit(o: GarageVisitOptions): () => void {
  const { events } = o;
  let door: DoorWatch | undefined;
  let interior: GarageInterior | undefined;

  const close = (): void => {
    if (!interior) return;
    o.render.setView(undefined);
    interior.dispose();
    interior = undefined;
    events.emit(driveInputBlocked, false);
    events.emit(garageChanged, false);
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
        events.emit(garageChanged, interior !== undefined);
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
    events.on(skinApplied, () => {
      const vehicle = o.vehicle();
      if (vehicle) interior?.setVehicle(vehicle);
    }),
  ];
  return () => {
    close();
    for (const off of offs) off();
  };
}
