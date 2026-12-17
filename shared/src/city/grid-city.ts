// A simple generated city: a square street grid. Each block is a raised sidewalk with box
// buildings on lots, or a park; dashed centre lines on the streets; walls around the edge.
// Places fill a block each with one building and a door on the street: the cooperative house
// (M17), where the player starts parked at its door, and the garage.
// Pure and seeded per block (rule 12), so the client, tools and server get the same city.
import { createRng } from '../core/random.ts';
import type { CityConfig } from './config.schema.ts';
import { generateRouteLoop, type CityRoute, type GroundPoint } from './route-loop.ts';
import { generateSpeedRoad, type CityPortal, type SpeedRoad } from './speed-road.ts';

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

/** The street grid: centre lines, and the width of every street. Unit: meters. */
export interface CityStreets {
  /** x of the streets along Z, ascending. */
  readonly xs: readonly number[];
  /** z of the streets along X, ascending. */
  readonly zs: readonly number[];
  readonly width: number;
}

export interface CityLayout {
  /** Road surface at y = 0, centred on the origin, walls and margin included. */
  readonly ground: { readonly width: number; readonly depth: number; readonly color: string };
  readonly streets: CityStreets;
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
  /** Buildings the bus drives up to: stopping at the door opens them. */
  readonly places: Readonly<Record<PlaceId, CityPlace>>;
  /** The long road to try top speeds, away from the city. */
  readonly speedRoad: SpeedRoad;
  /** Circles on the road that take the vehicle somewhere else. */
  readonly portals: readonly CityPortal[];
  /** On the right-hand lane, a little before the cooperative house door, facing it. */
  readonly spawn: { readonly position: [number, number, number]; readonly yaw: number };
}

export const PLACE_IDS = ['coopHouse', 'garage', 'fuelStation'] as const;
export type PlaceId = (typeof PLACE_IDS)[number];

/** A place: one building filling its block, and its door on the right-hand lane in front. */
export interface CityPlace {
  readonly building: CityBox;
  readonly door: GroundPoint;
  /** Driving direction at the door (0 = +Z). Unit: radians. */
  readonly yaw: number;
}

/** Doors are on streets driven toward +X. Unit: radians. */
const STREET_YAW = Math.PI / 2;

export function generateGridCity(cfg: CityConfig['testCity']): CityLayout {
  const { blockSize, roadWidth, colors } = cfg;
  const pitch = blockSize + roadWidth;
  const sizeX = cfg.blocksX * pitch + roadWidth;
  const sizeZ = cfg.blocksZ * pitch + roadWidth;
  /** Centre of street number i (0 = the edge street). */
  const streetX = (i: number): number => i * pitch + roadWidth / 2 - sizeX / 2;
  const streetZ = (j: number): number => j * pitch + roadWidth / 2 - sizeZ / 2;

  const placeAt = new Map<string, PlaceId>();
  for (const id of PLACE_IDS) {
    const [i, j] = cfg.places[id].block;
    if (i >= cfg.blocksX || j >= cfg.blocksZ) {
      throw new Error(`The ${id} block (${i}, ${j}) is outside the city`);
    }
    if (placeAt.has(`${i}/${j}`)) throw new Error(`Two places on block (${i}, ${j})`);
    placeAt.set(`${i}/${j}`, id);
  }
  const inner = blockSize - 2 * cfg.sidewalkWidth;

  const blocks: CityBox[] = [];
  const parks: CityBox[] = [];
  const buildings: CityBox[] = [];
  for (let i = 0; i < cfg.blocksX; i++) {
    for (let j = 0; j < cfg.blocksZ; j++) {
      const rng = createRng(cfg.seed).fork(`block/${i}/${j}`);
      const x = streetX(i) + pitch / 2;
      const z = streetZ(j) + pitch / 2;
      const base = { x, y: 0, z, width: blockSize, depth: blockSize, height: cfg.sidewalkHeight };
      const isPlace = placeAt.has(`${i}/${j}`);
      if (!isPlace && rng.chance(cfg.parkChance)) {
        parks.push({ ...base, color: colors.park });
        continue;
      }
      blocks.push({ ...base, color: colors.sidewalk });
      if (isPlace) continue; // its one building is added below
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

  // A place fills its block; its door faces the street on the -Z side, driven toward +X so the
  // building is on the right (Madagascar drives on the right)
  const doorOf = ([i, j]: readonly [number, number]): GroundPoint => [
    streetX(i) + pitch / 2,
    streetZ(j) + roadWidth / 4,
  ];
  const place = (id: PlaceId): CityPlace => {
    const { block, floors, color } = cfg.places[id];
    const building: CityBox = {
      x: streetX(block[0]) + pitch / 2,
      y: cfg.sidewalkHeight,
      z: streetZ(block[1]) + pitch / 2,
      width: inner,
      depth: inner,
      height: floors * cfg.floorHeight,
      color,
    };
    buildings.push(building);
    return { building, door: doorOf(block), yaw: STREET_YAW };
  };
  const places = {
    coopHouse: place('coopHouse'),
    garage: place('garage'),
    fuelStation: place('fuelStation'),
  };
  const { door, yaw: doorYaw } = places.coopHouse;

  const { block: speedBlock } = cfg.speedRoad;
  if (speedBlock[0] >= cfg.blocksX || speedBlock[1] >= cfg.blocksZ) {
    throw new Error(`The speed road block (${speedBlock.join(', ')}) is outside the city`);
  }
  if (placeAt.has(speedBlock.join('/'))) {
    throw new Error(`The speed road circle is at the door of a place (${speedBlock.join(', ')})`);
  }

  const route = generateRouteLoop(
    cfg,
    { pitch, streetX, streetZ },
    createRng(cfg.seed).fork('route'),
  );
  const back = cfg.spawnBehind;
  return {
    ground: {
      width: sizeX + 2 * (t + cfg.groundMargin),
      depth: sizeZ + 2 * (t + cfg.groundMargin),
      color: colors.road,
    },
    streets: {
      xs: Array.from({ length: cfg.blocksX + 1 }, (_, i) => streetX(i)),
      zs: Array.from({ length: cfg.blocksZ + 1 }, (_, j) => streetZ(j)),
      width: roadWidth,
    },
    blocks,
    parks,
    buildings,
    markings,
    walls,
    route,
    places,
    ...generateSpeedRoad(cfg, doorOf(speedBlock), STREET_YAW),
    spawn: {
      position: [
        door[0] - Math.sin(doorYaw) * back,
        cfg.spawnHeight,
        door[1] - Math.cos(doorYaw) * back,
      ],
      yaw: doorYaw,
    },
  };
}
