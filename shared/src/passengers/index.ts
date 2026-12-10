// Public interface of passengers' shared part (M7): the rules of a bus run, its config and events.
export { passengersConfig, type PassengersConfig } from './config.ts';
export { runAcceptRequested, runChanged } from './events.ts';
export {
  acceptRun,
  canAccept,
  createRunState,
  runView,
  stepRun,
  stopOfVisit,
  type BusSample,
  type Passenger,
  type RoutePoint,
  type RunEvent,
  type RunRoute,
  type RunState,
  type RunStatus,
  type RunView,
} from './run.ts';
