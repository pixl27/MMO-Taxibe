// Public interface of bus upkeep and shops (M10), shared part: vehicle parts (data in
// shared/data/upkeep/), the rules of buying and fitting them, and what they do to a vehicle.
// Client-safe. Design notes 1.8.
export type { CarSetup, GarageLevel } from './data.schema.ts';
export {
  garageChanged,
  garageDoorChanged,
  garageEnterRequested,
  garageLeaveRequested,
  garageLook,
  garageSectionShown,
  garageWatched,
  partRefused,
  partRequested,
  partsShopChanged,
} from './events.ts';
export {
  parseGarageVisit,
  parsePartRefusal,
  parsePartRequest,
  UPKEEP_MESSAGES,
} from './messages.ts';
export {
  applyPartRequest,
  NO_PARTS,
  partPrice,
  partsShopView,
  partState,
  specWithParts,
  type MissingPart,
  type Part,
  type PartAction,
  type PartRefusal,
  type PartRequest,
  type PartState,
  type PartsShopView,
  type PartView,
  type VehicleParts,
} from './parts.ts';
export { PARTS_STATE_FIELD, PartsState, readParts, writeParts } from './state.ts';
export {
  GARAGE_SECTIONS,
  PART_CATEGORIES,
  vehicleStats,
  type GarageSection,
  type PartCategory,
  type VehicleStats,
} from './stats.ts';
