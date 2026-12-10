// Public interface of passengers (M7, client part). Other modules follow the run through the
// events in @taxibe/shared (runChanged) and ask to accept the route with runAcceptRequested;
// nothing else is needed from here.
export type { BusRun } from './organisms/bus-run.ts';
