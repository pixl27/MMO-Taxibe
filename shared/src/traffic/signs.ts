// Where the city's road signs stand (M11): traffic lights and stop signs at crossings, speed
// limit signs along the streets. Seeded per crossing and street (rule 12), so every client and
// the server get the same signs. Vehicles drive on the right.
import type { CityStreets, GroundPoint } from '../city/index.ts';
import { createRng } from '../core/random.ts';
import type { TrafficConfig } from './config.schema.ts';

export type Axis = 'x' | 'z';
export type SignKind = 'light' | 'stop';

export interface Junction {
  readonly x: number;
  readonly z: number;
  readonly control: SignKind | 'none';
  /** Lights: the street that is green first. Stop signs: the street that must stop. */
  readonly axis: Axis;
}

/** A sign by the road, for vehicles driving along `direction`. */
export interface RoadSign {
  readonly position: GroundPoint;
  readonly direction: GroundPoint;
}

/** One way into a crossing that has a light or a stop sign. */
export interface Approach extends RoadSign {
  readonly kind: SignKind;
  readonly junction: Junction;
  /** Middle of the stop line, across the right-hand lane. */
  readonly line: GroundPoint;
}

export interface TrafficSigns {
  readonly streets: CityStreets;
  /** By street number: junctions[i][j] is where street xs[i] meets street zs[j]. */
  readonly junctions: readonly (readonly Junction[])[];
  readonly approaches: readonly Approach[];
  readonly speedSigns: readonly RoadSign[];
}

const DIRECTIONS: readonly GroundPoint[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** The sign a vehicle driving along `axis` meets at a junction, if any. */
export function signFor(junction: Junction, axis: Axis): SignKind | undefined {
  if (junction.control === 'none') return undefined;
  return junction.control === 'light' || junction.axis === axis ? junction.control : undefined;
}

/** From a junction's centre to its stop lines. Unit: meters. */
export function stopLineDistance(streets: CityStreets, cfg: TrafficConfig): number {
  return streets.width / 2 + cfg.signs.lineGap;
}

export function generateTrafficSigns(
  streets: CityStreets,
  seed: string,
  cfg: TrafficConfig,
): TrafficSigns {
  const { xs, zs, width } = streets;
  const s = cfg.signs;
  const rng = createRng(seed).fork('traffic');
  const toLine = stopLineDistance(streets, cfg);
  const junctions = xs.map((x, i) =>
    zs.map((z, j): Junction => {
      const r = rng.fork(`junction/${i}/${j}`);
      const edgeX = i === 0 || i === xs.length - 1;
      const edgeZ = j === 0 || j === zs.length - 1;
      const at = { x, z };
      const axis = r.pick(['x', 'z'] as const);
      if (edgeX && edgeZ) return { ...at, control: 'none', axis }; // a bend, not a crossing
      if (!edgeX && !edgeZ && r.chance(s.lightChance)) return { ...at, control: 'light', axis };
      if (!r.chance(s.stopChance)) return { ...at, control: 'none', axis };
      // At a T the street that ends gives way
      return { ...at, control: 'stop', axis: edgeX ? 'x' : edgeZ ? 'z' : axis };
    }),
  );

  const approaches: Approach[] = [];
  const speedSigns: RoadSign[] = [];
  junctions.forEach((column, i) =>
    column.forEach((junction, j) => {
      for (const direction of DIRECTIONS) {
        const [dx, dz] = direction;
        /** `ahead` along the direction from the junction's centre, `side` to its right. */
        const at = (ahead: number, side: number): GroundPoint => [
          junction.x + dx * ahead - dz * side,
          junction.z + dz * ahead + dx * side,
        ];
        const kerb = width / 2 + s.roadsideInset;
        const kind = signFor(junction, dx === 0 ? 'z' : 'x');
        if (kind && junctions[i - dx]?.[j - dz]) {
          const position = at(-toLine, kerb);
          approaches.push({ kind, junction, direction, position, line: at(-toLine, width / 4) });
        }
        // Leaving the junction: the limit on the street ahead
        const street = rng.fork(`street/${i}/${j}/${dx}/${dz}`);
        if (junctions[i + dx]?.[j + dz] && street.chance(s.speedSignChance)) {
          speedSigns.push({ direction, position: at(width / 2 + s.speedSignAfter, kerb) });
        }
      }
    }),
  );
  return { streets, junctions, approaches, speedSigns };
}

/** Where a moving vehicle is on the street grid. */
export interface StreetPlace {
  /** The next junction ahead. */
  readonly junction: Junction;
  readonly axis: Axis;
  /** Driving toward +X or +Z (1), or -X or -Z (-1). */
  readonly heading: 1 | -1;
  /** To that junction's centre. Unit: meters. */
  readonly toCentre: number;
  /** From the centre line, positive on the right-hand side. Unit: meters. */
  readonly right: number;
}

/** The street and next junction of a vehicle at (x, z) moving along (dx, dz), if on a street. */
export function placeOnStreets(
  signs: TrafficSigns,
  x: number,
  z: number,
  dx: number,
  dz: number,
): StreetPlace | undefined {
  const { xs, zs, width } = signs.streets;
  const alongX = Math.abs(dx) >= Math.abs(dz);
  const heading = (alongX ? dx : dz) >= 0 ? 1 : -1;
  const [along, across] = alongX ? [x, z] : [z, x];
  const [crossings, centres] = alongX ? [xs, zs] : [zs, xs];
  const street = centres.findIndex((centre) => Math.abs(across - centre) <= width / 2);
  if (street < 0) return undefined;
  const next =
    heading > 0
      ? crossings.findIndex((at) => at >= along)
      : crossings.findLastIndex((at) => at <= along);
  if (next < 0) return undefined;
  const offset = (across - centres[street]!) * heading;
  return {
    junction: alongX ? signs.junctions[next]![street]! : signs.junctions[street]![next]!,
    axis: alongX ? 'x' : 'z',
    heading,
    toCentre: Math.abs(crossings[next]! - along),
    right: alongX ? offset : -offset,
  };
}
