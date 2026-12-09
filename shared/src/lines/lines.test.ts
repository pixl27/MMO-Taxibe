import { describe, expect, it } from 'vitest';
import { buildCatalogs } from '../core/i18n.ts';
import { loadModuleData } from '../core/node/data-files.ts';
import { sharedPaths } from '../core/node/paths.ts';
import { readTranslationFiles } from '../core/node/translation-files.ts';
import {
  checkLinesData,
  lineFamilySchema,
  markTypeRegistrySchema,
  type LineFamily,
  type LineVariant,
  type MarkTypeRegistry,
} from './data.schema.ts';
import { markTypeKey, markValueKey, variantDisplayName, variantParts } from './display.ts';
import { allVariants, findVariant, linesFromFiles, MARK_TYPES_FILE } from './lines.ts';
import { distanceMeters, drivenPath, routeLengthMeters } from './route.ts';

const registry: MarkTypeRegistry = {
  markTypes: [
    {
      key: 'color',
      kind: 'choice',
      order: 20,
      values: [{ value: 'mena', displayColor: '#c62828' }],
    },
    { key: 'suffix', kind: 'text', order: 10 },
    { key: 'branch', kind: 'symbol', order: 30 },
  ],
};

const loop = {
  kind: 'loop' as const,
  path: [
    [47.5, -18.9],
    [47.51, -18.9],
    [47.51, -18.91],
  ] as [number, number][],
};
const stops = [
  { id: 'a', name: 'A', position: [47.5, -18.9] as [number, number] },
  { id: 'b', name: 'B', position: [47.51, -18.9] as [number, number] },
];
function variant(id: string, marks: LineVariant['marks']): LineVariant {
  return { id, marks, fare: 600, busCap: 5, stops, route: loop };
}
const family147: LineFamily = {
  id: '147',
  designation: '147',
  variants: [
    variant('147', []),
    variant('147-d-mena', [
      { type: 'color', value: 'mena' },
      { type: 'suffix', value: 'D' },
    ]),
  ],
};
const files = (...families: LineFamily[]) =>
  new Map<string, unknown>([
    [MARK_TYPES_FILE, registry],
    ...families.map((f) => [f.id, f] as const),
  ]);

describe('line schemas', () => {
  it('accept a family and the registry', () => {
    expect(lineFamilySchema.safeParse(family147).success).toBe(true);
    expect(markTypeRegistrySchema.safeParse(registry).success).toBe(true);
  });

  it('keep designations as text and ids lowercase', () => {
    expect(lineFamilySchema.safeParse({ ...family147, designation: 147 }).success).toBe(false);
    expect(lineFamilySchema.safeParse({ ...family147, id: 'Line 147' }).success).toBe(false);
  });

  it('reject fares that are not whole ariary', () => {
    const bad = { ...family147, variants: [{ ...variant('x', []), fare: 600.5 }] };
    expect(lineFamilySchema.safeParse(bad).success).toBe(false);
  });
});

describe('checkLinesData', () => {
  it('accepts valid data', () => {
    expect(checkLinesData(files(family147))).toEqual([]);
  });

  it('reports bad references and duplicates', () => {
    const bad: LineFamily = {
      id: 'e',
      designation: 'E',
      variants: [
        variant('147', [{ type: 'night', value: 'yes' }]),
        variant('e-x', [{ type: 'color', value: 'purple' }]),
        variant('e-y', [{ type: 'night', value: 'yes' }]),
      ],
    };
    const data = files(family147);
    data.set('e', { ...bad, id: 'wrong' });
    const problems = checkLinesData(data).join('\n');
    expect(problems).toContain('id "wrong" must match the file name');
    expect(problems).toContain('id already used in 147.json');
    expect(problems).toContain('unknown mark type "night"');
    expect(problems).toContain('"purple" is not an allowed color');
    expect(problems).toContain('same marks');
  });
});

describe('display names', () => {
  const translate = (key: string) => (key === markValueKey('color', 'mena') ? 'Mena' : undefined);

  it('orders marks by the registry, after the designation', () => {
    const [, dMena] = family147.variants;
    expect(variantDisplayName(family147, dMena!, registry, translate)).toBe('147 D Mena');
    expect(variantParts(family147, dMena!, registry, translate)[2]).toEqual({
      type: 'color',
      text: 'Mena',
      known: true,
      displayColor: '#c62828',
    });
  });

  it('shows the plain designation without marks', () => {
    expect(variantDisplayName(family147, family147.variants[0]!, registry)).toBe('147');
  });

  it('keeps branch symbols and unknown mark types as text', () => {
    const e: LineFamily = { id: 'e', designation: 'E', variants: [] };
    const branch = variant('e-epsilon', [
      { type: 'express', value: 'X' },
      { type: 'branch', value: 'ε' },
    ]);
    const parts = variantParts(e, branch, registry);
    expect(parts.map((p) => p.text)).toEqual(['E', 'ε', 'X']);
    expect(parts[2]?.known).toBe(false);
  });

  it('falls back to the raw value when a label is missing', () => {
    expect(variantDisplayName(family147, family147.variants[1]!, registry)).toBe('147 D mena');
  });
});

describe('lookups', () => {
  it('finds variants by id', () => {
    const data = linesFromFiles(files(family147));
    expect(allVariants(data)).toHaveLength(2);
    expect(findVariant(data, '147-d-mena')?.family.designation).toBe('147');
    expect(findVariant(data, '999')).toBeUndefined();
  });
});

describe('route geometry', () => {
  it('measures distances', () => {
    // One degree of latitude is about 111.2 km
    expect(distanceMeters([47.5, -19], [47.5, -18])).toBeCloseTo(111_195, -2);
  });

  it('closes loops and returns along out-and-back routes', () => {
    expect(drivenPath(loop)).toHaveLength(4);
    const outAndBack = { kind: 'outAndBack' as const, outbound: loop.path };
    expect(drivenPath(outAndBack)).toEqual([...loop.path, loop.path[1], loop.path[0]]);
    const oneWay =
      distanceMeters(loop.path[0]!, loop.path[1]!) + distanceMeters(loop.path[1]!, loop.path[2]!);
    expect(routeLengthMeters(outAndBack)).toBeCloseTo(2 * oneWay, 6);
  });
});

describe('real line data', () => {
  it('loads and has translated labels for every mark type and choice value', async () => {
    const data = linesFromFiles(await loadModuleData('lines'));
    expect(allVariants(data).length).toBeGreaterThan(0);
    const catalogs = buildCatalogs((await readTranslationFiles(sharedPaths.i18n)).files);
    for (const [language, catalog] of Object.entries(catalogs)) {
      for (const type of data.registry.markTypes) {
        expect(catalog[markTypeKey(type.key)], `${language}: ${type.key}`).toBeDefined();
        if (type.kind !== 'choice') continue;
        for (const { value } of type.values) {
          expect(catalog[markValueKey(type.key, value)], `${language}: ${value}`).toBeDefined();
        }
      }
    }
  });
});
