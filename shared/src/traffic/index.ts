// Public interface of traffic rules (M11, shared part): road signs, traffic lights and offenses.
// Client-safe.
export {
  trafficConfig,
  trafficServerConfig,
  type TrafficConfig,
  type TrafficServerConfig,
} from './config.ts';
export {
  offenseFined,
  roadSignalChanged,
  type OffenseNotice,
  type RoadSignalView,
} from './events.ts';
export {
  LIGHT_COLORS,
  lightColor,
  stepLights,
  type LightColor,
  type LightState,
} from './lights.ts';
export { LIGHT_PHASE_STATE_FIELD, parseOffenseNotice, TRAFFIC_MESSAGES } from './messages.ts';
export { createOffenseWatch, OFFENSES, type Motion, type Offense } from './offenses.ts';
export type { OffenseWatch } from './offenses.ts';
export {
  generateTrafficSigns,
  placeOnStreets,
  signFor,
  stopLineDistance,
  type Approach,
  type Axis,
  type Junction,
  type RoadSign,
  type SignKind,
  type StreetPlace,
  type TrafficSigns,
} from './signs.ts';
