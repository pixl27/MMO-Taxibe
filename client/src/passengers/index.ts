// Public interface of passengers (M7, client part). Other modules follow the run through the
// events in @taxibe/shared (runChanged, runFinished) and assign a route with runAssigned;
// the server's passengers come each frame through passengersRendered. Riders are drawn in every
// bus by this module; the receveur picks and outlines them with pickRider / outlineRider. Vehicle
// interiors and the bus frame helpers are shared from here too.
export type { BusRun } from './organisms/bus-run.ts';
export { passengersRendered, type BusLoad, type WaitingPassengerView } from './events.ts';
export { createSyncedPassengers, type SyncedPassengers } from './organisms/synced-passengers.ts';
export { outlineRider, pickRider } from './atoms/drawn-riders.ts';
export { busPointToWorld, busRotation } from './atoms/bus-frame.ts';
export { vehicleGround, vehicleInterior } from './atoms/interiors.ts';
