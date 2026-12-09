// Schemas for line data (design-notes 1.1). Files: shared/data/lines/
//   mark-types.json   the mark type registry (suffix, color, branch symbol, ...)
//   <family>.json     one line family (e.g. "147") with its variants (e.g. "147 D Mena")
// New kinds of variant marks are added to the registry as data; no code change needed.
import { ANY_DATA_FILE, defineDataSchema, z } from '../schema.ts';
import { MARK_TYPES_FILE } from './lines.ts';

/** Lowercase ids: letters, digits and dashes, e.g. "147-d-mena". */
const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'lowercase letters, digits and dashes');
const markKey = z.string().regex(/^[a-z][a-zA-Z]*$/, 'camelCase key, e.g. "color"');
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'color like "#c62828"');

const markTypeBase = {
  key: markKey,
  /** Position in display names: lower comes first, after the designation. */
  order: z.number().int(),
  /** Optional icon id (asset), for the route editor and signboards. */
  icon: id.optional(),
};

export const markTypeSchema = z.discriminatedUnion('kind', [
  z.strictObject({ ...markTypeBase, kind: z.literal('text') }),
  z.strictObject({ ...markTypeBase, kind: z.literal('symbol') }),
  z.strictObject({
    ...markTypeBase,
    kind: z.literal('choice'),
    values: z
      .array(z.strictObject({ value: id, displayColor: hexColor.optional() }))
      .min(1)
      .describe('Allowed values; their labels come from shared/i18n/lines/.'),
  }),
]);

export const markTypeRegistrySchema = z.strictObject({ markTypes: z.array(markTypeSchema).min(1) });

/** [longitude, latitude] in degrees (GeoJSON order). */
export const lonLatSchema = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);

export const stopSchema = z.strictObject({
  id,
  /** Place name shown to players (proper noun, not translated). */
  name: z.string().min(1),
  position: lonLatSchema,
});

export const routeSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('loop'),
    /** Closed circuit: the last point connects back to the first. */
    path: z.array(lonLatSchema).min(3),
  }),
  z.strictObject({
    kind: z.literal('outAndBack'),
    /** From the first terminus to the second. */
    outbound: z.array(lonLatSchema).min(2),
    /** The way back, when it differs from the outbound path reversed. */
    inbound: z.array(lonLatSchema).min(2).optional(),
  }),
]);

export const markSchema = z.strictObject({ type: markKey, value: z.string().min(1) });

export const lineVariantSchema = z.strictObject({
  /** Stable id used everywhere in code, saves and network messages (never the number). */
  id,
  marks: z.array(markSchema).describe('Optional marks that tell this variant apart.'),
  cooperative: id.optional().describe('Id of the (fictional) cooperative running it.'),
  fare: z.number().int().positive().describe('Flat fare. Unit: whole ariary.'),
  busCap: z.number().int().positive().describe('Most buses allowed on this variant at once.'),
  /** In driving order along the route. */
  stops: z.array(stopSchema).min(2),
  route: routeSchema,
});

export const lineFamilySchema = z.strictObject({
  /** Same as the file name, e.g. "147". */
  id,
  /** Number or letter shown on the bus, always text: "147", "E". */
  designation: z.string().min(1),
  variants: z.array(lineVariantSchema).min(1),
});

export type MarkType = z.infer<typeof markTypeSchema>;
export type MarkTypeRegistry = z.infer<typeof markTypeRegistrySchema>;
export type LonLat = z.infer<typeof lonLatSchema>;
export type Stop = z.infer<typeof stopSchema>;
export type Route = z.infer<typeof routeSchema>;
export type Mark = z.infer<typeof markSchema>;
export type LineVariant = z.infer<typeof lineVariantSchema>;
export type LineFamily = z.infer<typeof lineFamilySchema>;

/** Checks across files: references to the registry, unique ids, distinct variants. */
export function checkLinesData(files: ReadonlyMap<string, unknown>): string[] {
  const problems: string[] = [];
  const registry = files.get(MARK_TYPES_FILE) as MarkTypeRegistry;
  const types = new Map(registry.markTypes.map((t) => [t.key, t]));
  if (types.size !== registry.markTypes.length) problems.push('mark-types.json has duplicate keys');

  const variantIds = new Map<string, string>();
  for (const [file, value] of files) {
    if (file === MARK_TYPES_FILE) continue;
    const family = value as LineFamily;
    if (family.id !== file)
      problems.push(`${file}.json: id "${family.id}" must match the file name`);
    const identities = new Set<string>();
    for (const variant of family.variants) {
      const where = `${file}.json, variant "${variant.id}"`;
      const previous = variantIds.get(variant.id);
      if (previous) problems.push(`${where}: id already used in ${previous}.json`);
      variantIds.set(variant.id, file);

      const seenTypes = new Set<string>();
      for (const mark of variant.marks) {
        const type = types.get(mark.type);
        if (!type) problems.push(`${where}: unknown mark type "${mark.type}"`);
        else if (type.kind === 'choice' && !type.values.some((v) => v.value === mark.value)) {
          problems.push(`${where}: "${mark.value}" is not an allowed ${mark.type}`);
        }
        if (seenTypes.has(mark.type)) problems.push(`${where}: mark "${mark.type}" given twice`);
        seenTypes.add(mark.type);
      }
      const identity = [...variant.marks]
        .map((m) => `${m.type}=${m.value}`)
        .sort()
        .join('|');
      if (identities.has(identity)) {
        problems.push(`${where}: another variant of "${family.designation}" has the same marks`);
      }
      identities.add(identity);

      const stopIds = new Set<string>();
      for (const stop of variant.stops) {
        if (stopIds.has(stop.id)) problems.push(`${where}: stop id "${stop.id}" used twice`);
        stopIds.add(stop.id);
      }
    }
  }
  return problems;
}

export const dataSchemas = [
  defineDataSchema({
    module: 'lines',
    files: { [MARK_TYPES_FILE]: markTypeRegistrySchema, [ANY_DATA_FILE]: lineFamilySchema },
    required: [MARK_TYPES_FILE],
    check: checkLinesData,
  }),
];
