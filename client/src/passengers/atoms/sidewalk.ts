// Atom: moves a point of the bus route (lane centre, where the server puts passengers) onto the
// sidewalk beside it, on the same side and at the same distance as the stop signs.
import type { CityRoute, GroundPoint } from '@taxibe/shared';

export interface Sidewalk {
  /** The sidewalk spot next to the route point closest to (x, z). */
  spot(x: number, z: number): GroundPoint;
  /** Index of the stop whose lane position is within `radius` of (x, z), or -1. */
  stopAt(x: number, z: number, radius: number): number;
}

interface Segment {
  readonly ax: number;
  readonly az: number;
  /** Unit direction. */
  readonly dx: number;
  readonly dz: number;
  readonly length: number;
}

export function createSidewalk(route: CityRoute): Sidewalk {
  const corners = route.path;
  const segments: Segment[] = corners.map(([ax, az], i) => {
    const [bx, bz] = corners[(i + 1) % corners.length]!;
    const length = Math.hypot(bx - ax, bz - az) || 1;
    return { ax, az, dx: (bx - ax) / length, dz: (bz - az) / length, length };
  });

  /** Closest segment to (x, z), and the distance along it. */
  const closest = (x: number, z: number): { segment: Segment; along: number } => {
    let best = { segment: segments[0]!, along: 0 };
    let bestSquared = Infinity;
    for (const segment of segments) {
      const t = (x - segment.ax) * segment.dx + (z - segment.az) * segment.dz;
      const along = Math.max(0, Math.min(segment.length, t));
      const px = segment.ax + segment.dx * along - x;
      const pz = segment.az + segment.dz * along - z;
      const squared = px * px + pz * pz;
      if (squared < bestSquared) {
        bestSquared = squared;
        best = { segment, along };
      }
    }
    return best;
  };

  // Which side and how far: from the terminus, lane position to sign
  const reference = route.stops[0];
  let offset = 0;
  if (reference && segments.length > 0) {
    const [px, pz] = reference.position;
    const { segment } = closest(px, pz);
    // Signed distance along the segment's normal (-dz, dx)
    offset = -segment.dz * (reference.sign[0] - px) + segment.dx * (reference.sign[1] - pz);
  }

  return {
    spot(x, z) {
      if (segments.length === 0) return [x, z];
      const { segment, along } = closest(x, z);
      return [
        segment.ax + segment.dx * along - segment.dz * offset,
        segment.az + segment.dz * along + segment.dx * offset,
      ];
    },
    stopAt(x, z, radius) {
      return route.stops.findIndex(
        (stop) => Math.hypot(stop.position[0] - x, stop.position[1] - z) <= radius,
      );
    },
  };
}
