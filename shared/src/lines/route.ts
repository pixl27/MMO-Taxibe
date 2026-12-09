// Route geometry helpers. Positions are [longitude, latitude] in degrees.
import type { LonLat, Route } from './data.schema.ts';

/** Mean Earth radius (physical constant, not a tunable value). */
const EARTH_RADIUS_METERS = 6_371_008.8;
const DEGREES_TO_RADIANS = Math.PI / 180;

/** Great-circle distance (haversine). */
export function distanceMeters(a: LonLat, b: LonLat): number {
  const lat1 = a[1] * DEGREES_TO_RADIANS;
  const lat2 = b[1] * DEGREES_TO_RADIANS;
  const dLat = lat2 - lat1;
  const dLon = (b[0] - a[0]) * DEGREES_TO_RADIANS;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

function pathLength(points: readonly LonLat[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += distanceMeters(points[i - 1]!, points[i]!);
  return total;
}

/** The points a bus drives, in order. A loop ends back at its first point. */
export function drivenPath(route: Route): LonLat[] {
  if (route.kind === 'loop') return [...route.path, route.path[0]!];
  const back = route.inbound ?? [...route.outbound].reverse();
  return [...route.outbound, ...back.slice(1)];
}

/** Length of one full run of the route. */
export function routeLengthMeters(route: Route): number {
  return pathLength(drivenPath(route));
}
