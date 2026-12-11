// Atom: minimap geometry. The bus sits at the centre facing up, so the map turns with it (like a
// car GPS). Screen x goes right, y goes down. Pure, unit-tested.

/** [x, z] on the ground (meters) or [x, y] on the minimap (pixels from its centre). */
export type Point2 = readonly [number, number];

/** Rotation the map is drawn with (canvas `rotate`), for a bus facing `yaw` (0 = +Z). */
export const mapRotation = (yaw: number): number => yaw - Math.PI;

/** A ground point on the minimap, in pixels from its centre. */
export function toMinimap(point: Point2, bus: Point2, yaw: number, scale: number): Point2 {
  const a = mapRotation(yaw);
  const dx = point[0] - bus[0];
  const dz = point[1] - bus[1];
  return [
    (dx * Math.cos(a) - dz * Math.sin(a)) * scale,
    (dx * Math.sin(a) + dz * Math.cos(a)) * scale,
  ];
}

/** Keeps a minimap point inside the square of half side `half`, pulled toward the centre. */
export function clampToSquare(p: Point2, half: number): { point: Point2; clamped: boolean } {
  const m = Math.max(Math.abs(p[0]), Math.abs(p[1]));
  if (m <= half) return { point: p, clamped: false };
  const k = half / m;
  return { point: [p[0] * k, p[1] * k], clamped: true };
}
