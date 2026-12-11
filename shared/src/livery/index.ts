// Public interface of liveries (M19, shared part): livery slots, skin data types, config and
// events. Skins themselves are data in shared/data/livery/.
export { LIVERY_SLOTS, slotOfMaterial, type LiverySlot } from './slots.ts';
export type { PbrLook, PbrSkin, Skin, ToonLook, ToonSkin } from './data.schema.ts';
export { liveryConfig, type LiveryConfig } from './config.ts';
export {
  garageDoorChanged,
  skinApplied,
  skinSelectRequested,
  skinsOffered,
  type SkinSummary,
} from './events.ts';
export { skinSummary } from './summary.ts';
