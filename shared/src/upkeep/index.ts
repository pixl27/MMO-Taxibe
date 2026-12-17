// Public interface of bus upkeep and shops (M10), shared part: vehicle parts (data in
// shared/data/upkeep/), the rules of buying and fitting them, and what they do to a vehicle.
// Client-safe. Design notes 1.8.
export type { CarSetup, GarageLevel } from './data.schema.ts';
export {
  conditionFactors,
  conditionWarnings,
  freshCondition,
  PERFECT,
  sameFactors,
  specWithCondition,
  stepCondition,
  type ConditionFactors,
  type ConditionInput,
  type ConditionSavings,
  type ConditionWarning,
  type VehicleCondition,
} from './condition.ts';
export { upkeepConfig, type ConditionConfig, type UpkeepConfig } from './config.ts';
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
  fuelStationChanged,
  refuelRequested,
  repairRequested,
  serviceRefused,
  vehicleConditionChanged,
  type ConditionView,
} from './events.ts';
export {
  parseGarageVisit,
  parsePartRefusal,
  parsePartRequest,
  parseRepairRequest,
  parseServiceRefusal,
  SERVICE_REFUSALS,
  UPKEEP_MESSAGES,
  type ServiceRefusal,
} from './messages.ts';
export {
  REPAIR_KINDS,
  refuel,
  refuelQuote,
  repair,
  repairPrice,
  type RepairKind,
} from './service.ts';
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
export {
  CONDITION_STATE_FIELD,
  ConditionState,
  PARTS_STATE_FIELD,
  PartsState,
  readCondition,
  readParts,
  writeCondition,
  writeParts,
} from './state.ts';
export {
  GARAGE_SECTIONS,
  PART_CATEGORIES,
  vehicleStats,
  type GarageSection,
  type PartCategory,
  type VehicleStats,
} from './stats.ts';
