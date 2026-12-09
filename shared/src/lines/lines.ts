// Access to loaded line data. Data comes validated from Core's data loader
// (server: loadModuleData('lines'); tests and tools the same).
import type { LineFamily, LineVariant, MarkTypeRegistry } from './data.schema.ts';

/** The mark type registry: shared/data/lines/mark-types.json. Every other file is a line family. */
export const MARK_TYPES_FILE = 'mark-types';

export interface LinesData {
  readonly registry: MarkTypeRegistry;
  /** Sorted by id. */
  readonly families: readonly LineFamily[];
}

export interface VariantRef {
  readonly family: LineFamily;
  readonly variant: LineVariant;
}

/** Builds LinesData from validated files (file name → parsed value). */
export function linesFromFiles(files: ReadonlyMap<string, unknown>): LinesData {
  const registry = files.get(MARK_TYPES_FILE) as MarkTypeRegistry | undefined;
  if (!registry) throw new Error(`Line data has no ${MARK_TYPES_FILE}.json`);
  const families = [...files]
    .filter(([name]) => name !== MARK_TYPES_FILE)
    .map(([, value]) => value as LineFamily)
    .sort((a, b) => a.id.localeCompare(b.id));
  return { registry, families };
}

export function allVariants(data: LinesData): VariantRef[] {
  return data.families.flatMap((family) => family.variants.map((variant) => ({ family, variant })));
}

/** Finds a variant by its stable id. */
export function findVariant(data: LinesData, variantId: string): VariantRef | undefined {
  return allVariants(data).find((ref) => ref.variant.id === variantId);
}
