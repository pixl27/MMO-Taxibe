// Map coordinates ([longitude, latitude]) to game meters around a world origin:
// x = meters east, z = meters north (the convention of the game world and of headings,
// where heading 0 faces +z). An equirectangular projection: accurate to well under a meter
// across a city, which is all one game area spans.
import type { LonLat } from './data.schema.ts';

/** Mean Earth radius (physical constant, not a tunable value). */
const EARTH_RADIUS_METERS = 6_371_008.8;
const DEGREES_TO_RADIANS = Math.PI / 180;

export interface LocalPoint {
  readonly x: number;
  readonly z: number;
}

export function toLocalMeters(position: LonLat, origin: LonLat): LocalPoint {
  const metersPerDegree = EARTH_RADIUS_METERS * DEGREES_TO_RADIANS;
  return {
    x: (position[0] - origin[0]) * metersPerDegree * Math.cos(origin[1] * DEGREES_TO_RADIANS),
    z: (position[1] - origin[1]) * metersPerDegree,
  };
}
