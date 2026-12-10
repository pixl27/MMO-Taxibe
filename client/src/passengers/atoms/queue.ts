// Atom: where people stand at a stop. A line along the kerb next to the sign: people waiting
// queue behind it (against the driving direction), people who got off stand ahead of it.
import type { RoutePoint } from '@taxibe/shared';

export type QueueSide = 'waiting' | 'alighted';

/** Ground spot [x, z] of the person at `place` (0 = next to the sign) in the line. */
export function queueSpot(
  sign: RoutePoint,
  yaw: number,
  place: number,
  spacing: number,
  side: QueueSide,
): RoutePoint {
  const along = (side === 'waiting' ? -1 : 1) * (place + 1) * spacing;
  return [sign[0] + Math.sin(yaw) * along, sign[1] + Math.cos(yaw) * along];
}
