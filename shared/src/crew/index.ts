// Public interface of crews (M8), shared part: buses separate from players, the driver, and roles
// registered by other modules (the receveur, M30). Client-safe. Design notes 1.20.
export { crewServerConfig, type CrewServerConfig } from './config.ts';
export {
  crewMemberJoined,
  crewMemberLeft,
  crewRoleRegistered,
  localCrewChanged,
  type CrewMemberRef,
} from './events.ts';
export {
  CREW_MESSAGES,
  parseCrewChoice,
  parseTakeSeat,
  type CrewChoice,
  type TakeSeat,
} from './messages.ts';
export {
  DRIVER,
  DRIVER_ROLE,
  isRoleId,
  type CrewRoleDefinition,
  type CrewRoleId,
} from './roles.ts';
export { BUSES_STATE_FIELD, BusState } from './state.ts';
