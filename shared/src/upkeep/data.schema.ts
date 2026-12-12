// Schema for what a car can get at the garage (M10). Files: shared/data/upkeep/<vehicle id>.json,
// one per car: its level names and its parts, each with as many levels as that car has. Adding a
// car, a part or a level is data only (CLAUDE.md rule 10). Names are fictional (design notes
// 1.13). Also the schema of garage levels.
import { ANY_DATA_FILE, defineDataSchema, z } from '../schema.ts';
import { GARAGE_SECTIONS, PART_CATEGORIES, PART_STATS } from './stats.ts';

const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'lowercase letters, digits and dashes');
const key = z.string().regex(/^upkeep\.[a-zA-Z0-9.]+$/, 'key in shared/i18n/upkeep/');
const MAX_LEVELS = 10;

const levelSchema = z.strictObject({
  priceAriary: z.number().int().positive().describe('In-game money only. Unit: whole ariary.'),
  effects: z
    .partialRecord(z.enum(PART_STATS), z.number().positive().max(5))
    .refine((effects) => Object.keys(effects).length > 0, 'a level must change something')
    .describe(
      'Factor on each driving value of the base car (1.05 = 5% more). A level replaces the one before, it does not add to it.',
    ),
});

const partSchema = z.strictObject({
  id,
  category: z.enum(PART_CATEGORIES),
  nameKey: key,
  textKey: key.describe('What the part does, in one sentence.'),
  requires: z
    .record(id, z.number().int().min(1).max(MAX_LEVELS))
    .default({})
    .describe('Parts that must be fitted first, with the level they need.'),
  conflicts: z
    .array(id)
    .default([])
    .describe('Parts that come off when this one is fitted (both ways).'),
  levels: z.array(levelSchema).min(1).max(MAX_LEVELS).describe('Lowest first.'),
});

export const carSetupSchema = z.strictObject({
  vehicle: id.describe('Same as the file name: shared/data/vehicles/<id>.json.'),
  tiers: z
    .array(key)
    .min(1)
    .max(MAX_LEVELS)
    .describe('Level names of this car, lowest first. A part may have fewer levels.'),
  parts: z.array(partSchema).min(1),
});

export type CarSetup = z.infer<typeof carSetupSchema>;

/** Checks of one car: ids are unique, links and their levels exist, nothing needs itself. */
function carProblems(setup: CarSetup): string[] {
  const problems: string[] = [];
  const parts = new Map(setup.parts.map((part) => [part.id, part]));
  if (parts.size < setup.parts.length) problems.push('two parts have the same id');
  const needs = (from: string, target: string, seen = new Set<string>()): boolean =>
    Object.keys(parts.get(from)?.requires ?? {}).some((next) => {
      if (next === target) return true;
      if (seen.has(next)) return false;
      seen.add(next);
      return needs(next, target, seen);
    });
  for (const part of setup.parts) {
    if (part.levels.length > setup.tiers.length) {
      problems.push(`"${part.id}" has ${part.levels.length} levels but the car names fewer`);
    }
    for (const [other, level] of Object.entries(part.requires)) {
      const needed = parts.get(other);
      if (!needed) problems.push(`"${part.id}" names unknown "${other}"`);
      else if (level > needed.levels.length) {
        problems.push(`"${part.id}" needs level ${level} of "${other}", which has fewer`);
      }
    }
    if (needs(part.id, part.id)) problems.push(`"${part.id}" requires itself`);
    for (const other of part.conflicts) {
      if (!parts.has(other)) problems.push(`"${part.id}" names unknown "${other}"`);
      if (other === part.id || needs(part.id, other)) {
        problems.push(`"${part.id}" conflicts with "${other}", which it needs`);
      }
    }
  }
  return problems;
}

export function checkCarSetups(files: ReadonlyMap<string, unknown>): string[] {
  return [...files].flatMap(([file, value]) => {
    const setup = value as CarSetup;
    const problems = carProblems(setup);
    if (setup.vehicle !== file) problems.push('vehicle must match the file name');
    return problems.map((problem) => `${file}.json: ${problem}`);
  });
}

const positive = z.number().positive();
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'color like "#bfd1e6"');
const vec3 = z.tuple([z.number(), z.number(), z.number()]);
const standing = { x: z.number(), y: z.number().describe('Bottom.'), z: z.number() };
const boxSchema = z.strictObject({
  ...standing,
  width: positive,
  height: positive,
  depth: positive,
  color,
});
const shotSchema = z.strictObject({
  yaw: z.number().describe('Around the vehicle: 0 in front, positive to its left. Unit: radians.'),
  pitch: z.number().describe('Above the horizon. Unit: radians.'),
  distance: positive,
  target: vec3.describe('What the camera looks at.'),
});

/**
 * Inside of a garage. Files: shared/data/garages/<id>.json. The vehicle stands at the origin
 * facing +Z, the floor is y = 0, the room is centred on it. Unit: meters.
 */
export const garageLevelSchema = z.strictObject({
  id,
  size: vec3.describe('Room width (x), height (y) and depth (z): the camera stays inside.'),
  background: color,
  lights: z.strictObject({
    ambient: z.strictObject({ skyColor: color, groundColor: color, intensity: positive }),
    directional: z.array(z.strictObject({ color, intensity: positive, position: vec3 })).max(3),
  }),
  camera: z.strictObject({
    fovDegrees: positive.max(120),
    near: positive,
    far: positive,
    wallMargin: positive.describe('The camera keeps this far from the walls and ceiling.'),
    keepOut: z
      .tuple([positive, positive])
      .describe(
        'Ellipse around the vehicle the camera stays out of: half width (x), half length (z).',
      ),
    smoothing: positive.describe('How fast it moves to the next view (higher: faster). Unit: 1/s.'),
    pitchMin: z.number(),
    pitchMax: z.number(),
    dragRadiansPerPixel: positive,
    shots: z.record(z.enum(GARAGE_SECTIONS), shotSchema).describe('View of each section.'),
  }),
  boxes: z.array(boxSchema).describe('Walls, floor and furniture, drawn as one mesh.'),
  lamps: z.array(boxSchema).describe('Boxes that glow.'),
  cylinders: z.array(z.strictObject({ ...standing, radius: positive, height: positive, color })),
});

export type GarageLevel = z.infer<typeof garageLevelSchema>;

export const dataSchemas = [
  defineDataSchema({
    module: 'upkeep',
    files: { [ANY_DATA_FILE]: carSetupSchema },
    check: checkCarSetups,
  }),
  defineDataSchema({
    module: 'garages',
    files: { [ANY_DATA_FILE]: garageLevelSchema },
    check: (files) =>
      [...files]
        .filter(([file, level]) => (level as GarageLevel).id !== file)
        .map(([file]) => `${file}.json: id must match the file name`),
  }),
];
