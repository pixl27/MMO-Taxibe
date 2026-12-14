// Atom: floor-plan geometry the editor needs on top of shared/src/vehicles/interior.ts. Pure
// functions over [x, z] points in the vehicle's body frame (meters, +Z forward, +X left).
import { insidePolygon, type FloorPoint } from '@taxibe/shared';

/** Rounds to a grid step (no snapping when step is 0). */
export function snap(value: number, step: number): number {
  return step > 0 ? Math.round(value / step) * step : value;
}

/** Rounds to a number of decimals, for clean saved files. */
export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function cross(o: FloorPoint, a: FloorPoint, b: FloorPoint): number {
  return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
}

function onSegment(a: FloorPoint, b: FloorPoint, p: FloorPoint): boolean {
  return (
    Math.min(a[0], b[0]) - 1e-9 <= p[0] &&
    p[0] <= Math.max(a[0], b[0]) + 1e-9 &&
    Math.min(a[1], b[1]) - 1e-9 <= p[1] &&
    p[1] <= Math.max(a[1], b[1]) + 1e-9
  );
}

/** Do segments a–b and c–d cross or touch? */
export function segmentsTouch(a: FloorPoint, b: FloorPoint, c: FloorPoint, d: FloorPoint): boolean {
  const d1 = cross(c, d, a);
  const d2 = cross(c, d, b);
  const d3 = cross(a, b, c);
  const d4 = cross(a, b, d);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0)))
    return true;
  const eps = 1e-9;
  return (
    (Math.abs(d1) < eps && onSegment(c, d, a)) ||
    (Math.abs(d2) < eps && onSegment(c, d, b)) ||
    (Math.abs(d3) < eps && onSegment(a, b, c)) ||
    (Math.abs(d4) < eps && onSegment(a, b, d))
  );
}

/** Do two polygons overlap or touch (so the receveur can walk from one to the other)? */
export function polygonsTouch(a: readonly FloorPoint[], b: readonly FloorPoint[]): boolean {
  if (a.some(([x, z]) => insidePolygon(b, x, z))) return true;
  if (b.some(([x, z]) => insidePolygon(a, x, z))) return true;
  for (let i = 0, j = a.length - 1; i < a.length; j = i++) {
    for (let k = 0, l = b.length - 1; k < b.length; l = k++) {
      if (segmentsTouch(a[j]!, a[i]!, b[l]!, b[k]!)) return true;
    }
  }
  return false;
}

/** Groups of polygons connected to each other (indices), for the "one floor" check. */
export function connectedGroups(polygons: readonly (readonly FloorPoint[])[]): number[][] {
  const seen = new Set<number>();
  const groups: number[][] = [];
  for (let start = 0; start < polygons.length; start++) {
    if (seen.has(start)) continue;
    const group: number[] = [];
    const queue = [start];
    seen.add(start);
    while (queue.length > 0) {
      const index = queue.pop()!;
      group.push(index);
      for (let other = 0; other < polygons.length; other++) {
        if (!seen.has(other) && polygonsTouch(polygons[index]!, polygons[other]!)) {
          seen.add(other);
          queue.push(other);
        }
      }
    }
    groups.push(group.sort((x, y) => x - y));
  }
  return groups;
}

/** The nearest point on any polygon edge, the polygon it belongs to and the edge's direction. */
export function nearestEdge(
  polygons: readonly (readonly FloorPoint[])[],
  x: number,
  z: number,
): { point: FloorPoint; polygon: number; along: FloorPoint } | undefined {
  let best: { point: FloorPoint; polygon: number; along: FloorPoint } | undefined;
  let bestSq = Infinity;
  polygons.forEach((polygon, p) => {
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const a = polygon[j]!;
      const b = polygon[i]!;
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const lengthSq = dx * dx + dz * dz;
      if (lengthSq === 0) continue;
      const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / lengthSq));
      const point: FloorPoint = [a[0] + t * dx, a[1] + t * dz];
      const d = (point[0] - x) ** 2 + (point[1] - z) ** 2;
      if (d < bestSq) {
        bestSq = d;
        const length = Math.sqrt(lengthSq);
        best = { point, polygon: p, along: [dx / length, dz / length] };
      }
    }
  });
  return best;
}

/** Normalized direction, or [0, 0] for a zero vector. */
export function normalize([x, z]: FloorPoint): FloorPoint {
  const length = Math.hypot(x, z);
  return length === 0 ? [0, 0] : [x / length, z / length];
}

/** Floor-plan direction of a yaw (0 looks forward, +Z; π/2 looks left, +X). */
export function yawDirection(yaw: number): FloorPoint {
  return [Math.sin(yaw), Math.cos(yaw)];
}

/** Yaw of a floor-plan direction (inverse of yawDirection). */
export function directionYaw([x, z]: FloorPoint): number {
  return Math.atan2(x, z);
}
