// Public interface of the receveur (M30), shared part: the role it adds to crews, its messages,
// the collection rule, its synced state and events. Client-safe. Design notes 1.20.
// Nothing outside this module depends on it: removing it leaves a drivers-only game.
export { collectRefusal, riderReach, type CollectCheck, type CollectRefusal } from './collect.ts';
export { receveurConfig, type ReceveurConfig } from './config.ts';
export {
  bodyToWorld,
  busSpeed,
  busYaw,
  doorDistanceOutside,
  doorRefusal,
  leftBehind,
  nearestDoor,
  stepInPlace,
  stepOutPlace,
  worldToBody,
  type BusPose,
  type DoorCheck,
  type DoorRefusal,
  type NearestDoor,
  type Place,
} from './door.ts';
export { fareCollected, fareCollectRefused } from './events.ts';
export {
  parseCollectFare,
  parseReceveurPose,
  parseReceveurView,
  RECEVEUR_MESSAGES,
  type CollectFare,
  type ReceveurPose,
  type ReceveurView,
} from './messages.ts';
export { RECEVEUR, RECEVEUR_ROLE } from './role.ts';
export { RECEVEURS_STATE_FIELD, ReceveurState } from './state.ts';
