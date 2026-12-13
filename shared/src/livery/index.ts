// Public interface of liveries (M19, shared part): livery slots, skin data types, config, events,
// and the synced skin of each vehicle (message and state). Skins themselves are data in
// shared/data/livery/.
export { LIVERY_SLOTS, slotOfMaterial, type LiverySlot } from './slots.ts';
export type { PbrLook, PbrSkin, Skin, ToonLook, ToonSkin } from './data.schema.ts';
export { liveryConfig, type LiveryConfig } from './config.ts';
export {
  otherSkinApplied,
  skinApplied,
  skinSelectRequested,
  skinsOffered,
  type SkinSummary,
} from './events.ts';
export { LIVERY_MESSAGES, parseSkinChoice } from './messages.ts';
export { LIVERIES_STATE_FIELD, LiveryState } from './state.ts';
export { skinSummary } from './summary.ts';
