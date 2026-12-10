// Public interface of the lines module (M6). Types come from the schemas as type-only exports,
// so the client gets them without Zod.
export type {
  LineFamily,
  LineVariant,
  LonLat,
  Mark,
  MarkType,
  MarkTypeRegistry,
  Route,
  Stop,
} from './data.schema.ts';
export {
  markTypeKey,
  markValueKey,
  variantDisplayName,
  variantParts,
  type DisplayPart,
  type Translate,
} from './display.ts';
export { linesConfig, type LinesConfig } from './config.ts';
export { distanceMeters, drivenPath, routeLengthMeters } from './route.ts';
export { toLocalMeters, type LocalPoint } from './local-meters.ts';
export {
  MARK_TYPES_FILE,
  allVariants,
  findVariant,
  linesFromFiles,
  type LinesData,
  type VariantRef,
} from './lines.ts';
