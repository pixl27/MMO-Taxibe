// Public interface of cooperatives (M17, shared part): membership and mission rules, data types,
// config and events. Cooperatives themselves are data in shared/data/coops/. Client-safe.
export type { Cooperative, Mission } from './data.schema.ts';
export { coopsConfig, type CoopsConfig } from './config.ts';
export {
  coopHouseChanged,
  coopJoinRequested,
  coopLeaveRequested,
  missionCancelRequested,
  missionChanged,
  missionTakeRequested,
  type CoopHouseView,
  type MissionSummary,
  type MissionView,
} from './events.ts';
export {
  activeMission,
  cancelMission,
  coopHouseView,
  createCoopState,
  finishLoop,
  joinCoop,
  leaveCoop,
  missionView,
  takeMission,
  type CoopState,
} from './membership.ts';
