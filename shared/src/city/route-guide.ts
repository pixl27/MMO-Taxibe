// Where to head for a stop of a route loop: along the loop when the bus is on it (so the guide
// follows the streets and the driving direction), straight at the stop when it is not.
import type { GroundPoint } from './route-loop.ts';

export interface RouteGuideOptions {
  /** How far along the loop the guide looks ahead of the bus. Unit: meters. */
  readonly lookahead: number;
  /** The bus counts as on the loop within this distance of it. Unit: meters. */
  readonly onRouteDistance: number;
}

interface Projection {
  /** Distance along the loop from its first corner. Unit: meters. */
  readonly along: number;
  /** Distance from the loop. Unit: meters. */
  readonly off: number;
}

function segments(path: readonly GroundPoint[]) {
  let start = 0;
  return path.map((a, i) => {
    const b = path[(i + 1) % path.length]!;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const segment = { a, b, length, start };
    start += length;
    return segment;
  });
}

function project(loop: ReturnType<typeof segments>, p: GroundPoint): Projection {
  let best: Projection = { along: 0, off: Infinity };
  for (const { a, b, length, start } of loop) {
    if (length === 0) continue;
    const dx = (b[0] - a[0]) / length;
    const dz = (b[1] - a[1]) / length;
    const t = Math.min(length, Math.max(0, (p[0] - a[0]) * dx + (p[1] - a[1]) * dz));
    const off = Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1]);
    if (off < best.off) best = { along: start + t, off };
  }
  return best;
}

function pointAt(loop: ReturnType<typeof segments>, along: number): GroundPoint {
  for (const { a, b, length, start } of loop) {
    if (along <= start + length && length > 0) {
      const t = (along - start) / length;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    }
  }
  return loop[0]!.a;
}

/** The point the bus should head for to reach `target` (a point on the loop) the legal way. */
export function routeGuide(
  path: readonly GroundPoint[],
  bus: GroundPoint,
  target: GroundPoint,
  o: RouteGuideOptions,
): GroundPoint {
  const loop = segments(path);
  const total = loop.reduce((sum, s) => sum + s.length, 0);
  const here = project(loop, bus);
  if (total === 0 || here.off > o.onRouteDistance) return target;
  const ahead = (project(loop, target).along - here.along + total) % total;
  return pointAt(loop, (here.along + Math.min(o.lookahead, ahead)) % total);
}
