// A simple generated city: a square street grid. Each block is a raised sidewalk with box
// buildings on lots, or a park; dashed centre lines on the streets; walls around the edge.
// Pure and seeded per block (rule 12), so the client, tools and server get the same city.
import { createRng } from '../core/random.ts';
import type { CityConfig } from './config.schema.ts';
import { generateRouteLoop, type CityRoute } from './route-loop.ts';

/** A box standing on `y`. x and z are its centre. Unit: meters. */
export interface CityBox {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Size along X. */
  readonly width: number;
  /** Size along Z. */
  readonly depth: number;
  readonly height: number;
  readonly color: string;
}

export interface CityLayout {
  /** Road surface at y = 0, centred on the origin, walls and margin included. */
  readonly ground: { readonly width: number; readonly depth: number; readonly color: string };
  /** Raised sidewalk blocks (solid). */
  readonly blocks: readonly CityBox[];
  /** Park blocks (solid, off-road). */
  readonly parks: readonly CityBox[];
  readonly buildings: readonly CityBox[];
  /** Paint on the road: looks only, not solid. */
  readonly markings: readonly CityBox[];
  readonly walls: readonly CityBox[];
  /** The bus route: a loop with a terminus and stops. */
  readonly route: CityRoute;
  /** On the right-hand lane, a little before the terminus, facing it. */
  readonly spawn: { readonly position: [number, number, number]; readonly yaw: number };
}

export function generateGridCity(cfg: CityConfig['testCity']): CityLayout {
  const { blockSize, roadWidth, colors } = cfg;
  const pitch = blockSize + roadWidth;
  const sizeX = cfg.blocksX * pitch + roadWidth;
  const sizeZ = cfg.blocksZ * pitch + roadWidth;
  /** Centre of street number i (0 = the edge street). */
  const streetX = (i: number): number => i * pitch + roadWidth / 2 - sizeX / 2;
  const streetZ = (j: number): number => j * pitch + roadWidth / 2 - sizeZ / 2;

  const blocks: CityBox[] = [];
  const parks: CityBox[] = [];
  const buildings: CityBox[] = [];
  for (let i = 0; i < cfg.blocksX; i++) {
    for (let j = 0; j < cfg.blocksZ; j++) {
      const rng = createRng(cfg.seed).fork(`block/${i}/${j}`);
      const x = streetX(i) + pitch / 2;
      const z = streetZ(j) + pitch / 2;
      const base = { x, y: 0, z, width: blockSize, depth: blockSize, height: cfg.sidewalkHeight };
      if (rng.chance(cfg.parkChance)) {
        parks.push({ ...base, color: colors.park });
        continue;
      }
      blocks.push({ ...base, color: colors.sidewalk });
      const inner = blockSize - 2 * cfg.sidewalkWidth;
      const lotsX = rng.int(...cfg.lotsPerSide);
      const lotsZ = rng.int(...cfg.lotsPerSide);
      for (let a = 0; a < lotsX; a++) {
        for (let b = 0; b < lotsZ; b++) {
          buildings.push({
            x: x - inner / 2 + (a + 0.5) * (inner / lotsX),
            y: cfg.sidewalkHeight,
            z: z - inner / 2 + (b + 0.5) * (inner / lotsZ),
            width: inner / lotsX - cfg.buildingGap,
            depth: inner / lotsZ - cfg.buildingGap,
            height: rng.int(...cfg.floors) * cfg.floorHeight,
            color: rng.pick(colors.buildings),
          });
        }
      }
    }
  }

  // Dashed centre line on every street segment between two crossings
  const markings: CityBox[] = [];
  const { dashLength, gapLength, width, height } = cfg.marking;
  const dashes = Math.floor(blockSize / (dashLength + gapLength));
  const dash = { y: 0, height, color: colors.marking };
  for (let s = 0; s < dashes; s++) {
    const along = (s + 0.5) * (dashLength + gapLength) - (dashes * (dashLength + gapLength)) / 2;
    for (let i = 0; i <= cfg.blocksX; i++) {
      for (let j = 0; j < cfg.blocksZ; j++) {
        const z = streetZ(j) + pitch / 2 + along;
        markings.push({ ...dash, x: streetX(i), z, width, depth: dashLength });
      }
    }
    for (let j = 0; j <= cfg.blocksZ; j++) {
      for (let i = 0; i < cfg.blocksX; i++) {
        const x = streetX(i) + pitch / 2 + along;
        markings.push({ ...dash, x, z: streetZ(j), width: dashLength, depth: width });
      }
    }
  }

  const t = cfg.wallThickness;
  const wall = { y: 0, height: cfg.wallHeight, color: colors.wall };
  const walls: CityBox[] = [
    { ...wall, x: -(sizeX + t) / 2, z: 0, width: t, depth: sizeZ + 2 * t },
    { ...wall, x: (sizeX + t) / 2, z: 0, width: t, depth: sizeZ + 2 * t },
    { ...wall, x: 0, z: -(sizeZ + t) / 2, width: sizeX, depth: t },
    { ...wall, x: 0, z: (sizeZ + t) / 2, width: sizeX, depth: t },
  ];

  const route = generateRouteLoop(
    cfg,
    { pitch, streetX, streetZ },
    createRng(cfg.seed).fork('route'),
  );
  const terminus = route.stops[0]!;
  const back = cfg.route.spawnBehind;
  return {
    ground: {
      width: sizeX + 2 * (t + cfg.groundMargin),
      depth: sizeZ + 2 * (t + cfg.groundMargin),
      color: colors.road,
    },
    blocks,
    parks,
    buildings,
    markings,
    walls,
    route,
    spawn: {
      position: [
        terminus.position[0] - Math.sin(terminus.yaw) * back,
        cfg.spawnHeight,
        terminus.position[1] - Math.cos(terminus.yaw) * back,
      ],
      yaw: terminus.yaw,
    },
  };
}
