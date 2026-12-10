import { beforeAll, describe, expect, it } from 'vitest';
import { configId } from '../core/config-reader.ts';
import { loadConfig } from '../core/node/config-files.ts';
import type { CityConfig } from './config.schema.ts';
import { generateGridCity, type CityBox } from './grid-city.ts';

let cfg: CityConfig['testCity'];

beforeAll(async () => {
  cfg = ((await loadConfig()).get(configId('client', 'city')) as CityConfig).testCity;
});

const inside = (inner: CityBox, outer: CityBox): boolean =>
  Math.abs(inner.x - outer.x) + inner.width / 2 <= outer.width / 2 + 1e-9 &&
  Math.abs(inner.z - outer.z) + inner.depth / 2 <= outer.depth / 2 + 1e-9;

describe('generated grid city', () => {
  it('is the same city for the same seed', () => {
    expect(generateGridCity(cfg)).toEqual(generateGridCity(cfg));
  });

  it('changes with the seed', () => {
    const other = generateGridCity({ ...cfg, seed: `${cfg.seed}-other` });
    expect(other.buildings).not.toEqual(generateGridCity(cfg).buildings);
  });

  it('has one block or park per grid cell', () => {
    const city = generateGridCity(cfg);
    expect(city.blocks.length + city.parks.length).toBe(cfg.blocksX * cfg.blocksZ);
  });

  it('keeps every building on its block, behind the sidewalk', () => {
    const city = generateGridCity(cfg);
    expect(city.buildings.length).toBeGreaterThan(0);
    for (const building of city.buildings) {
      const block = city.blocks.find((b) => inside(building, b));
      expect(block).toBeDefined();
      const lots = {
        ...block!,
        width: block!.width - 2 * cfg.sidewalkWidth,
        depth: block!.depth - 2 * cfg.sidewalkWidth,
      };
      expect(inside(building, lots)).toBe(true);
      expect(building.y).toBe(cfg.sidewalkHeight);
    }
  });

  it('spawns on a street, not on a block, inside the walls', () => {
    const city = generateGridCity(cfg);
    const [x, , z] = city.spawn.position;
    const point = { x, z, y: 0, width: 0, depth: 0, height: 0, color: '' };
    expect([...city.blocks, ...city.parks].some((b) => inside(point, b))).toBe(false);
    const [west, east] = city.walls;
    expect(x).toBeGreaterThan(west!.x);
    expect(x).toBeLessThan(east!.x);
  });
});
