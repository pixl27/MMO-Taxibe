// Public interface of passengers' shared part (M7): the rules of a bus run (run.ts) and of the
// server's passenger NPCs (simulation.ts), their config and events. Client-safe.
export { passengersConfig, type PassengerNpcConfig, type PassengersConfig } from './config.ts';
export {
  busEmptied,
  passengerAlighted,
  passengerBoarded,
  passengerFarePaid,
  passengerPaid,
  passengerRefunded,
  passengerGaveUp,
  passengerStopRequested,
  runAssigned,
  runChanged,
  runFinished,
  type PassengerRef,
} from './events.ts';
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
export { pointAlong, routePath, routePathFromLoop, type RoutePath } from './route-path.ts';
export { createScriptedBus, type ScriptedBus, type ScriptedBusOptions } from './scripted-bus.ts';
export {
  createPassengerSimulation,
  type AlightReason,
  type SimPassenger,
  type PassengerEvent,
  type PassengerPhase,
  type PassengerSimulation,
  type PassengerSimulationOptions,
  type SimBus,
} from './simulation.ts';
export { PASSENGERS_STATE_FIELD, PassengerState, PHASE_CODES } from './state.ts';
