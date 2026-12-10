// Public interface of Passengers (M7), shared part. Client-safe (no Zod, no Node).
export { passengersConfig, type PassengersConfig } from './config.ts';
export {
  passengerAlighted,
  passengerBoarded,
  passengerFarePaid,
  passengerGaveUp,
  passengerStopRequested,
  type PassengerRef,
} from './events.ts';
export { pointAlong, routePath, type RoutePath } from './route-path.ts';
export { createScriptedBus, type ScriptedBus, type ScriptedBusOptions } from './scripted-bus.ts';
export {
  createPassengerSimulation,
  type AlightReason,
  type Passenger,
  type PassengerEvent,
  type PassengerPhase,
  type PassengerSimulation,
  type PassengerSimulationOptions,
  type SimBus,
} from './simulation.ts';
export { PASSENGERS_STATE_FIELD, PassengerState, PHASE_CODES } from './state.ts';
