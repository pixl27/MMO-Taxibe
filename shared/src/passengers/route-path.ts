// A line variant's route in game meters, with distances along it, so passengers can be placed
// along the route and given a destination further along it.
import type { CityRoute } from '../city/index.ts';
import {
  drivenPath,
  toLocalMeters,
  type LineVariant,
  type LocalPoint,
  type LonLat,
} from '../lines/index.ts';

export interface RoutePath {
  readonly variantId: string;
  /** Points a bus drives, in order; the last one ends where the route starts again. */
  readonly points: readonly LocalPoint[];
  /** Distance from the start to each point. */
  readonly cumulative: readonly number[];
  readonly length: number;
  /** Stops, with their distance along the route. */
  readonly stops: readonly { readonly id: string; readonly name: string; readonly at: number }[];
}

function closestDistanceAlong(path: Omit<RoutePath, 'stops'>, target: LocalPoint): number {
  let best = 0;
  let bestSquared = Infinity;
  for (let i = 1; i < path.points.length; i++) {
    const a = path.points[i - 1]!;
    const b = path.points[i]!;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lengthSquared = dx * dx + dz * dz;
    const t =
      lengthSquared === 0
        ? 0
        : Math.max(0, Math.min(1, ((target.x - a.x) * dx + (target.z - a.z) * dz) / lengthSquared));
    const px = a.x + dx * t - target.x;
    const pz = a.z + dz * t - target.z;
    const squared = px * px + pz * pz;
    if (squared < bestSquared) {
      bestSquared = squared;
      best = path.cumulative[i - 1]! + Math.sqrt(lengthSquared) * t;
    }
  }
  return best;
}

function pathBase(variantId: string, points: readonly LocalPoint[]): Omit<RoutePath, 'stops'> {
  const cumulative = [0];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    cumulative.push(cumulative[i - 1]! + Math.hypot(b.x - a.x, b.z - a.z));
  }
  return { variantId, points, cumulative, length: cumulative.at(-1) ?? 0 };
}

export function routePath(variant: LineVariant, origin: LonLat): RoutePath {
  const base = pathBase(
    variant.id,
    drivenPath(variant.route).map((p) => toLocalMeters(p, origin)),
  );
  const stops = variant.stops.map((stop) => ({
    id: stop.id,
    name: stop.name,
    at: closestDistanceAlong(base, toLocalMeters(stop.position, origin)),
  }));
  return { ...base, stops };
}

/**
 * The generated city's bus loop (shared/city) as a route, so passengers can use it like a line
 * variant. Its id is the route id; stops are named by their id (the city has no stop names yet).
 */
export function routePathFromLoop(route: CityRoute): RoutePath {
  const corners = route.path.map(([x, z]) => ({ x, z }));
  // The loop closes back to its first corner
  const base = pathBase(route.id, corners.length > 0 ? [...corners, corners[0]!] : corners);
  const stops = route.stops.map((stop) => ({
    id: stop.id,
    name: stop.id,
    at: closestDistanceAlong(base, { x: stop.position[0], z: stop.position[1] }),
  }));
  return { ...base, stops };
}

/** The point `distance` meters along the route; wraps around, since buses keep running it. */
export function pointAlong(path: RoutePath, distance: number): LocalPoint {
  if (path.length === 0) return path.points[0] ?? { x: 0, z: 0 };
  const d = ((distance % path.length) + path.length) % path.length;
  let i = 1;
  while (i < path.cumulative.length - 1 && path.cumulative[i]! < d) i++;
  const a = path.points[i - 1]!;
  const b = path.points[i]!;
  const span = path.cumulative[i]! - path.cumulative[i - 1]!;
  const t = span === 0 ? 0 : (d - path.cumulative[i - 1]!) / span;
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
}
