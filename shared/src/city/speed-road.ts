// The speed road: one very long straight road, far out of sight of the city in the same world,
// to try how fast a vehicle goes. Circles on the road ("portals") lead there and back: the
// vehicle stops in one and is taken to its arrival point. Being part of the city layout, it has
// the same colliders on the client and the server. Pure, no randomness.
import type { CityConfig } from './config.schema.ts';
import type { CityBox } from './grid-city.ts';
import type { GroundPoint } from './route-loop.ts';

export interface CityPortal {
  readonly id: string;
  /** Where it leads. */
  readonly to: 'speedRoad' | 'city';
  /** Centre of the circle on the road. */
  readonly door: GroundPoint;
  readonly color: string;
  /** Where the vehicle arrives, and the direction it faces (0 = +Z). */
  readonly arrival: { readonly position: [number, number, number]; readonly yaw: number };
}

export interface SpeedRoad {
  /** Asphalt, its top at y = 0 (solid). */
  readonly road: CityBox;
  /** Grass on both sides (looks only, behind the barriers). */
  readonly verges: readonly CityBox[];
  /** Around the road (solid). */
  readonly barriers: readonly CityBox[];
  /** Lane dashes, posts and arches (looks only). */
  readonly decor: readonly CityBox[];
}

/** `cityDoor`: the circle in the city; `cityYaw`: driving direction there. */
export function generateSpeedRoad(
  city: CityConfig['testCity'],
  cityDoor: GroundPoint,
  cityYaw: number,
): { readonly speedRoad: SpeedRoad; readonly portals: readonly CityPortal[] } {
  const cfg = city.speedRoad;
  const { length, width, distance: x, barrier, post, arch, dash } = cfg;
  const thickness = city.colliderThickness;
  const end = length / 2;
  const flat = { y: -thickness, height: thickness, depth: length };

  const decor: CityBox[] = [];
  const dashes = Math.floor(length / (dash.length + dash.gap));
  for (let i = 0; i < dashes; i++) {
    const z = -end + (i + 0.5) * (dash.length + dash.gap);
    const { marking: paint } = city;
    const look = { y: 0, height: paint.height, color: city.colors.marking };
    decor.push({ ...look, x, z, width: dash.width, depth: dash.length });
  }
  const outside = width / 2 + barrier.thickness + post.size;
  const upright = (
    side: number,
    z: number,
    size: number,
    height: number,
    color: string,
  ): CityBox => ({
    x: x + side * outside,
    y: 0,
    z,
    width: size,
    depth: size,
    height,
    color,
  });
  for (let z = -end + post.every; z < end; z += post.every) {
    const braking = end - Math.abs(z) <= cfg.brakeZone;
    const color = braking ? cfg.colors.brakeZone : cfg.colors.post;
    for (const side of [-1, 1]) decor.push(upright(side, z, post.size, post.height, color));
  }
  for (let z = -end + arch.every; z < end; z += arch.every) {
    for (const side of [-1, 1]) {
      decor.push(upright(side, z, arch.size, arch.height, cfg.colors.arch));
    }
    decor.push({
      x,
      y: arch.height,
      z,
      width: 2 * outside + arch.size,
      depth: arch.size,
      height: arch.size,
      color: cfg.colors.arch,
    });
  }

  const wall = { y: 0, height: barrier.height, color: city.colors.wall };
  const side = (width + barrier.thickness) / 2;
  const tip = (length + barrier.thickness) / 2;
  const across = { width: width + 2 * barrier.thickness, depth: barrier.thickness };
  const vergeX = width / 2 + cfg.vergeWidth / 2;

  // Driving on the right: toward +Z on the -X side, back toward -Z on the +X side
  const lane = width / 4;
  const back = {
    to: 'city' as const,
    color: cfg.color,
    arrival: {
      position: [
        cityDoor[0] + Math.sin(cityYaw) * cfg.arrivalGap,
        city.spawnHeight,
        cityDoor[1] + Math.cos(cityYaw) * cfg.arrivalGap,
      ] as [number, number, number],
      yaw: cityYaw,
    },
  };
  return {
    speedRoad: {
      road: { ...flat, x, z: 0, width, color: city.colors.road },
      verges: [-1, 1].map((s) => ({
        ...flat,
        x: x + s * vergeX,
        z: 0,
        width: cfg.vergeWidth,
        color: city.colors.park,
      })),
      barriers: [
        { ...wall, x: x - side, z: 0, width: barrier.thickness, depth: length },
        { ...wall, x: x + side, z: 0, width: barrier.thickness, depth: length },
        { ...wall, ...across, x, z: -tip },
        { ...wall, ...across, x, z: tip },
      ],
      decor,
    },
    portals: [
      {
        id: 'speed-road',
        to: 'speedRoad',
        door: cityDoor,
        color: cfg.color,
        arrival: {
          position: [x - lane, city.spawnHeight, -end + cfg.doorInset + cfg.arrivalGap],
          yaw: 0,
        },
      },
      { ...back, id: 'city-from-start', door: [x + lane, -end + cfg.doorInset] },
      { ...back, id: 'city-from-end', door: [x - lane, end - cfg.doorInset] },
    ],
  };
}
