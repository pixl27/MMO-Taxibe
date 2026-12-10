import { describe, expect, it } from 'vitest';
import { checkSkinsData, skinSchema, type Skin } from './data.schema.ts';
import { skinSummary } from './summary.ts';
import { slotOfMaterial } from './slots.ts';

const toon = {
  id: 'toon-test',
  nameKey: 'livery.skins.toonTest',
  shading: 'toon',
  light: { threshold: 0.25, softness: 0.02 },
  edge: { bias: 0.6, start: 0.5, end: 0.7, color: '#19191d' },
  outline: null,
  slots: {
    paint: {
      color: '#f5c414',
      shade: '#a7840a',
      ambient: '#796003',
      specular: 0.5,
      specularColor: '#ffffff',
      specularSize: 0.07,
      matcap: 0,
    },
  },
} as const;

describe('slotOfMaterial', () => {
  it('maps a material named after a slot to that slot', () => {
    expect(slotOfMaterial('paint2')).toBe('paint2');
  });
  it('uses the vehicle mapping first', () => {
    expect(slotOfMaterial('SPR_Tire', { SPR_Tire: 'tire' })).toBe('tire');
    expect(slotOfMaterial('paint', { paint: 'trim' })).toBe('trim');
  });
  it('leaves other materials alone', () => {
    expect(slotOfMaterial('SPR_Unknown', { SPR_Tire: 'tire' })).toBeUndefined();
  });
});

describe('skins', () => {
  it('accepts a toon skin and refuses a PBR look in it', () => {
    expect(skinSchema.safeParse(toon).success).toBe(true);
    const broken = { ...toon, slots: { paint: { color: '#ffffff', metalness: 0, roughness: 1 } } };
    expect(skinSchema.safeParse(broken).success).toBe(false);
  });
  it('refuses an unknown slot', () => {
    expect(skinSchema.safeParse({ ...toon, slots: { roof: toon.slots.paint } }).success).toBe(
      false,
    );
  });
  it('checks the id against the file name and the edge order', () => {
    const skin = skinSchema.parse({
      ...toon,
      edge: { bias: 0.6, start: 0.7, end: 0.5, color: '#000000' },
    });
    expect(checkSkinsData(new Map([['other', skin]]))).toEqual([
      'other.json: id "toon-test" must match the file name',
      'other.json: edge.end must be above edge.start',
    ]);
  });
  it('shows paint and paint2 in the swatch, paint twice when there is no paint2', () => {
    const skin: Skin = skinSchema.parse(toon);
    expect(skinSummary(skin)).toEqual({
      id: 'toon-test',
      nameKey: 'livery.skins.toonTest',
      swatch: ['#f5c414', '#f5c414'],
    });
  });
});
