// The test route of the generated city: a loop around a seeded rectangle of blocks, driven
// clockwise seen from above so every corner is a right turn (Madagascar drives on the right).
// Stops sit mid-block on the right-hand kerb; stop 0 is the terminus, where runs start and end.
import type { Rng } from '../core/random.ts';
import type { CityConfig } from './config.schema.ts';

/** A point on the ground plane: [x, z]. Unit: meters. */
export type GroundPoint = readonly [number, number];

export interface CityStop {
  /** Stable within the route: `stop-<number>`. */
  readonly id: string;
  /** 0 = the terminus, then in driving order. */
  readonly number: number;
  /** Centre of the right-hand lane, where the bus stops. */
  readonly position: GroundPoint;
  /** On the sidewalk next to the lane: the stop sign and the people waiting. */
  readonly sign: GroundPoint;
  /** Driving direction at the stop (0 = +Z). Unit: radians. */
  readonly yaw: number;
}

export interface CityRoute {
  readonly id: string;
  /** Lane corners in driving order; the loop closes back to the first. */
  readonly path: readonly GroundPoint[];
  /** Stops in driving order, terminus first. */
  readonly stops: readonly CityStop[];
}

/** Street centre lines of the grid: street number i (0 = edge street) to a coordinate. */
export interface StreetGrid {
  readonly pitch: number;
  streetX(i: number): number;
  streetZ(j: number): number;
}

interface Slot {
  readonly middle: GroundPoint;
  readonly direction: GroundPoint;
}

export function generateRouteLoop(
  cfg: CityConfig['testCity'],
  grid: StreetGrid,
  rng: Rng,
): CityRoute {
  const r = cfg.route;
  if (r.blocksX > cfg.blocksX || r.blocksZ > cfg.blocksZ) {
    throw new Error(`The route (${r.blocksX}x${r.blocksZ} blocks) does not fit in the city`);
  }
  const i0 = rng.int(0, cfg.blocksX - r.blocksX);
  const j0 = rng.int(0, cfg.blocksZ - r.blocksZ);
  const [x0, x1] = [grid.streetX(i0), grid.streetX(i0 + r.blocksX)];
  const [z0, z1] = [grid.streetZ(j0), grid.streetZ(j0 + r.blocksZ)];
  const half = grid.pitch / 2;

  // One slot per block side, in driving order: +X along z0, +Z along x1, -X along z1, -Z along x0
  const slots: Slot[] = [];
  for (let i = 0; i < r.blocksX; i++) {
    slots.push({ middle: [grid.streetX(i0 + i) + half, z0], direction: [1, 0] });
  }
  for (let j = 0; j < r.blocksZ; j++) {
    slots.push({ middle: [x1, grid.streetZ(j0 + j) + half], direction: [0, 1] });
  }
  for (let i = r.blocksX - 1; i >= 0; i--) {
    slots.push({ middle: [grid.streetX(i0 + i) + half, z1], direction: [-1, 0] });
  }
  for (let j = r.blocksZ - 1; j >= 0; j--) {
    slots.push({ middle: [x0, grid.streetZ(j0 + j) + half], direction: [0, -1] });
  }
  if (r.stops > slots.length) {
    throw new Error(`The route has ${slots.length} block sides, too few for ${r.stops} stops`);
  }

  // Terminus first, then the other stops drawn without repeats and kept in driving order
  const terminus = rng.int(0, slots.length - 1);
  const others = slots.map((_, k) => k).filter((k) => k !== terminus);
  const chosen = [terminus];
  while (chosen.length < r.stops) chosen.push(...others.splice(rng.int(0, others.length - 1), 1));
  const order = (k: number): number => (k - terminus + slots.length) % slots.length;
  chosen.sort((a, b) => order(a) - order(b));

  const lane = cfg.roadWidth / 4;
  const kerb = cfg.roadWidth / 2 + r.signInset;
  const stops = chosen.map((k, number): CityStop => {
    const { middle, direction } = slots[k]!;
    // Right-hand side of the driving direction (d × up)
    const right: GroundPoint = [-direction[1], direction[0]];
    return {
      id: `stop-${number}`,
      number,
      position: [middle[0] + right[0] * lane, middle[1] + right[1] * lane],
      sign: [middle[0] + right[0] * kerb, middle[1] + right[1] * kerb],
      yaw: Math.atan2(direction[0], direction[1]),
    };
  });

  return {
    id: `${cfg.seed}/loop`,
    path: [
      [x0 + lane, z0 + lane],
      [x1 - lane, z0 + lane],
      [x1 - lane, z1 - lane],
      [x0 + lane, z1 - lane],
    ],
    stops,
  };
}
