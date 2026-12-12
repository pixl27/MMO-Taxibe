// Atom: big map geometry. The map never turns: +X goes right, +Z goes down. It shows one place at
// a time, the city or the speed road (3 km apart), whole, in a square. Pure, unit-tested.
import type { CityBox, CityLayout } from '@taxibe/shared';
import type { Point2 } from './minimap-math.ts';

export type MapArea = 'city' | 'speedRoad';

/** Where the bus is: what the map shows. */
export function areaOf(layout: CityLayout, [x, z]: Point2): MapArea {
  const { width, depth } = layout.ground;
  return Math.abs(x) <= width / 2 && Math.abs(z) <= depth / 2 ? 'city' : 'speedRoad';
}

export interface MapView {
  /** Pixels per meter. */
  readonly scale: number;
  /** A ground point on the map, in pixels from its top left corner. */
  toMap(point: Point2): Point2;
}

/** The whole area, centred in a square of `size` pixels with `margin` pixels around it. */
export function mapView(layout: CityLayout, area: MapArea, size: number, margin: number): MapView {
  // Up to the walls: the ground goes on past them
  const boxes: readonly CityBox[] = area === 'city' ? layout.walls : layout.speedRoad.barriers;
  const left = Math.min(...boxes.map((b) => b.x - b.width / 2));
  const right = Math.max(...boxes.map((b) => b.x + b.width / 2));
  const top = Math.min(...boxes.map((b) => b.z - b.depth / 2));
  const bottom = Math.max(...boxes.map((b) => b.z + b.depth / 2));
  const scale = (size - 2 * margin) / Math.max(right - left, bottom - top);
  const centerX = (left + right) / 2;
  const centerZ = (top + bottom) / 2;
  return {
    scale,
    toMap: ([x, z]) => [size / 2 + (x - centerX) * scale, size / 2 + (z - centerZ) * scale],
  };
}

/** Rotation of the bus arrow, drawn pointing up, for a bus facing `yaw` (0 = +Z). */
export const arrowRotation = (yaw: number): number => Math.PI - yaw;
