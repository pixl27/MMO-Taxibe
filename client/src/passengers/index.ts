// Public interface of passengers (M7, client part). Other modules follow the run through the
// events in @taxibe/shared (runChanged, runFinished) and assign a route with runAssigned;
// the server's passengers come each frame through passengersRendered.
export type { BusRun } from './organisms/bus-run.ts';
export { passengersRendered, type BusLoad, type WaitingPassengerView } from './events.ts';
export { createSyncedPassengers, type SyncedPassengers } from './organisms/synced-passengers.ts';
