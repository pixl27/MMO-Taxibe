// Floor geometry of vehicle interiors (M4, design notes 1.20): pure functions over interior data,
// used by the client (walking, placing riders), the server (checking the receveur) and the
// interior editor (M29). Points are [x, z] on the floor plan of the body frame.
import type { VehicleSpec } from './data.schema.ts';
import type { VehicleInterior } from './interior.schema.ts';

export type FloorPoint = readonly [number, number];

/**
 * Height of the ground under the vehicle at rest, in the frame of its physics body (the pose
 * players are synced with). Interior heights are measured from that ground, so a point of the
 * interior is at `y + groundInBody(wheels)` in the body frame. Springs sink to half their travel
 * at rest (driving README). Unit: meters.
 */
export function groundInBody(
  wheels: Pick<VehicleSpec['wheels'], 'mountY' | 'suspensionRest' | 'suspensionTravel' | 'radius'>,
): number {
  return wheels.mountY - (wheels.suspensionRest - wheels.suspensionTravel / 2) - wheels.radius;
}

/** Even-odd test: is the point inside the polygon? (Points exactly on an edge may go either way.) */
export function insidePolygon(polygon: readonly FloorPoint[], x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, zi] = polygon[i]!;
    const [xj, zj] = polygon[j]!;
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Is the point on the walkable floor (inside any of its polygons)? */
export function onFloor(
  interior: Pick<VehicleInterior, 'walkable'>,
  x: number,
  z: number,
): boolean {
  return interior.walkable.some((polygon) => insidePolygon(polygon, x, z));
}

/** Closest point to (x, z) on segment a–b. */
function closestOnSegment(a: FloorPoint, b: FloorPoint, x: number, z: number): FloorPoint {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const lengthSq = dx * dx + dz * dz;
  const t =
    lengthSq === 0 ? 0 : Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / lengthSq));
  return [a[0] + t * dx, a[1] + t * dz];
}

/** The point itself when it's on the floor, otherwise the nearest point on the floor's edge. */
export function clampToFloor(
  interior: Pick<VehicleInterior, 'walkable'>,
  x: number,
  z: number,
): FloorPoint {
  if (onFloor(interior, x, z)) return [x, z];
  let best: FloorPoint = [x, z];
  let bestSq = Infinity;
  for (const polygon of interior.walkable) {
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const p = closestOnSegment(polygon[j]!, polygon[i]!, x, z);
      const d = (p[0] - x) ** 2 + (p[1] - z) ** 2;
      if (d < bestSq) {
        bestSq = d;
        best = p;
      }
    }
  }
  return best;
}

/** Horizontal distance from (x, z) to the walkable floor (0 on it). Unit: meters. */
export function distanceToFloor(
  interior: Pick<VehicleInterior, 'walkable'>,
  x: number,
  z: number,
): number {
  const [cx, cz] = clampToFloor(interior, x, z);
  return Math.hypot(cx - x, cz - z);
}

/** Passenger places in fill order: seats first, then standing places, each in file order. */
export function spotFillOrder(interior: Pick<VehicleInterior, 'spots'>): number[] {
  const order = interior.spots.map((_, index) => index);
  const rank = (index: number) => (interior.spots[index]!.kind === 'seat' ? 0 : 1);
  return order.sort((a, b) => rank(a) - rank(b) || a - b);
}

const fillOrders = new WeakMap<object, readonly number[]>();

/**
 * The spot of a rider's place: place 0 is the first spot in fill order (seats first). Undefined
 * past the interior's capacity.
 */
export function placeSpot(
  interior: Pick<VehicleInterior, 'spots'>,
  place: number,
): VehicleInterior['spots'][number] | undefined {
  let order = fillOrders.get(interior);
  if (!order) fillOrders.set(interior, (order = spotFillOrder(interior)));
  const index = order[place];
  return index === undefined ? undefined : interior.spots[index];
}

/** How many passengers the vehicle carries. */
export function interiorCapacity(interior: Pick<VehicleInterior, 'spots'>): number {
  return interior.spots.length;
}

/** Problems with an interior's shape, for validation and the editor (empty when fine). */
export function interiorProblems(interior: VehicleInterior): string[] {
  const problems: string[] = [];
  const [sx, sz] = interior.receveurStart.position;
  if (!onFloor(interior, sx, sz)) problems.push('receveurStart is not on the walkable floor');
  for (const door of interior.doors) {
    const [ox, oz] = door.outward;
    if (Math.abs(Math.hypot(ox, oz) - 1) > 1e-3)
      problems.push(`door "${door.id}": outward must be normalized`);
  }
  const ids = new Set<string>();
  for (const door of interior.doors) {
    if (ids.has(door.id)) problems.push(`door id "${door.id}" is used twice`);
    ids.add(door.id);
  }
  return problems;
}
