import { beforeAll, describe, expect, it } from 'vitest';
import { configId } from '../core/config-reader.ts';
import { loadConfig } from '../core/node/config-files.ts';
import type { CityConfig } from './config.schema.ts';
import { createDoorWatch } from './doors.ts';
import { generateGridCity, PLACE_IDS, type CityBox } from './grid-city.ts';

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

  describe('places', () => {
    it('fill their block with one building each, never a park', () => {
      const city = generateGridCity({ ...cfg, parkChance: 1 });
      for (const id of PLACE_IDS) {
        const { building } = city.places[id];
        expect(city.parks.some((p) => inside(building, p))).toBe(false);
        expect(city.blocks.filter((b) => inside(building, b))).toHaveLength(1);
        expect(city.buildings.filter((b) => inside(b, building))).toEqual([building]);
        expect(building.color).toBe(cfg.places[id].color);
      }
    });

    it('spawns the vehicle on the lane before the house door, facing it, on the street', () => {
      const city = generateGridCity(cfg);
      const { door, yaw } = city.places.coopHouse;
      const [x, , z] = city.spawn.position;
      expect(city.spawn.yaw).toBe(yaw);
      const ahead = (door[0] - x) * Math.sin(yaw) + (door[1] - z) * Math.cos(yaw);
      expect(ahead).toBeCloseTo(cfg.spawnBehind);
      expect(Math.hypot(door[0] - x, door[1] - z)).toBeCloseTo(cfg.spawnBehind);
      for (const id of PLACE_IDS) {
        const [dx, dz] = city.places[id].door;
        const point = { x: dx, z: dz, y: 0, width: 0, depth: 0, height: 0, color: '' };
        expect([...city.blocks, ...city.parks].some((b) => inside(point, b))).toBe(false);
      }
    });

    it('refuses a place outside the city, or two on one block', () => {
      const outside = { ...cfg.places.garage, block: [cfg.blocksX, 0] as [number, number] };
      expect(() =>
        generateGridCity({ ...cfg, places: { ...cfg.places, garage: outside } }),
      ).toThrow(/outside the city/);
      const same = { ...cfg.places.garage, block: cfg.places.coopHouse.block };
      expect(() => generateGridCity({ ...cfg, places: { ...cfg.places, garage: same } })).toThrow(
        /Two places/,
      );
    });
  });

  describe('speed road', () => {
    const point = ([x, z]: readonly [number, number]): CityBox => ({
      x,
      z,
      y: 0,
      width: 0,
      depth: 0,
      height: 0,
      color: '',
    });

    it('has its circle in a free street: away from blocks, stops and other doors', () => {
      const city = generateGridCity(cfg);
      const out = city.portals.find(({ to }) => to === 'speedRoad')!;
      const spots = [out.door, [out.arrival.position[0], out.arrival.position[2]] as const];
      expect([...city.blocks, ...city.parks].some((b) => inside(point(out.door), b))).toBe(false);
      const others = [
        ...city.route.stops.map((stop) => stop.position),
        ...PLACE_IDS.map((id) => city.places[id].door),
      ];
      for (const [x, z] of others) {
        const gap = Math.hypot(x - out.door[0], z - out.door[1]);
        expect(gap).toBeGreaterThan(2 * cfg.doors.enterRadius);
      }
      expect(inside(point(spots[1]!), city.speedRoad.road)).toBe(true);
    });

    it('leads back to the city from both ends, out of the circles', () => {
      const city = generateGridCity(cfg);
      const back = city.portals.filter(({ to }) => to === 'city');
      expect(back).toHaveLength(2);
      for (const { door, arrival } of back) {
        expect(inside(point(door), city.speedRoad.road)).toBe(true);
        const [x, , z] = arrival.position;
        const solid = [...city.blocks, ...city.parks];
        expect(solid.some((b) => inside(point([x, z]), b))).toBe(false);
        for (const portal of city.portals) {
          const gap = Math.hypot(x - portal.door[0], z - portal.door[1]);
          expect(gap).toBeGreaterThan(cfg.doors.enterRadius);
        }
      }
    });

    it('refuses a circle outside the city or at the door of a place', () => {
      const at = (block: [number, number]) => () =>
        generateGridCity({ ...cfg, speedRoad: { ...cfg.speedRoad, block } });
      expect(at([cfg.blocksX, 0])).toThrow(/outside the city/);
      expect(at(cfg.places.garage.block)).toThrow(/door of a place/);
    });
  });

  describe('doors', () => {
    const door = [10, 20] as const;
    it('enters when stopped inside the radius, leaves when driving out of it', () => {
      const watch = createDoorWatch(door, cfg.doors);
      const r = cfg.doors.enterRadius;
      expect(watch.update([10, 0, 20 + r / 2], cfg.doors.stopSpeedKmh + 10)).toBeNull(); // moving
      expect(watch.update([10, 0, 20 + r / 2], 0)).toBe('entered');
      expect(watch.inside).toBe(true);
      expect(watch.update([10, 0, 20], 30)).toBeNull(); // still inside
      expect(watch.update([10, 0, 20 + r * 2], 30)).toBe('left');
      expect(watch.update([10, 0, 20 + r * 2], 0)).toBeNull(); // stopped outside
    });
  });

  describe('route', () => {
    const at = (x: number, z: number): CityBox => ({
      x,
      z,
      y: 0,
      width: 0,
      depth: 0,
      height: 0,
      color: '',
    });
    const onSegment = (
      p: readonly [number, number],
      a: readonly number[],
      b: readonly number[],
    ) => {
      const [ax, az] = [a[0]!, a[1]!];
      const [bx, bz] = [b[0]!, b[1]!];
      const cross = (bx - ax) * (p[1] - az) - (bz - az) * (p[0] - ax);
      const dot = (p[0] - ax) * (bx - ax) + (p[1] - az) * (bz - az);
      return Math.abs(cross) < 1e-6 && dot >= 0 && dot <= (bx - ax) ** 2 + (bz - az) ** 2;
    };

    it('has the configured stops, terminus first, with unique ids', () => {
      const { route } = generateGridCity(cfg);
      expect(route.stops).toHaveLength(cfg.route.stops);
      expect(route.stops[0]!.number).toBe(0);
      expect(new Set(route.stops.map((s) => s.id)).size).toBe(route.stops.length);
    });

    it('stops on the lane of the loop, with the sign on a sidewalk', () => {
      const city = generateGridCity(cfg);
      const { path, stops } = city.route;
      const solid = [...city.blocks, ...city.parks];
      for (const stop of stops) {
        const segment = path.findIndex((a, k) =>
          onSegment(stop.position, a, path[(k + 1) % path.length]!),
        );
        expect(segment).toBeGreaterThanOrEqual(0);
        expect(solid.some((b) => inside(at(...stop.position), b))).toBe(false);
        expect(solid.some((b) => inside(at(...stop.sign), b))).toBe(true);
      }
    });

    it('keeps the stops in driving order around the loop', () => {
      const { path, stops } = generateGridCity(cfg).route;
      // Distance along the loop from the first corner, then measured from the terminus
      const along = (p: readonly [number, number]): number => {
        let total = 0;
        for (let k = 0; k < path.length; k++) {
          const a = path[k]!;
          const b = path[(k + 1) % path.length]!;
          if (onSegment(p, a, b)) return total + Math.hypot(p[0] - a[0], p[1] - a[1]);
          total += Math.hypot(b[0] - a[0], b[1] - a[1]);
        }
        throw new Error('stop off the loop');
      };
      const length = path.reduce((sum, a, k) => {
        const b = path[(k + 1) % path.length]!;
        return sum + Math.hypot(b[0] - a[0], b[1] - a[1]);
      }, 0);
      const start = along(stops[0]!.position);
      const order = stops.map((s) => (along(s.position) - start + length) % length);
      expect(order).toEqual([...order].sort((a, b) => a - b));
    });

    it('refuses more stops than block sides', () => {
      const route = { ...cfg.route, blocksX: 1, blocksZ: 1, stops: 5 };
      expect(() => generateGridCity({ ...cfg, route })).toThrow(/too few/);
    });
  });
});
