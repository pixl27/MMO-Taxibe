// Stepping out of the bus at stops and back in (M30, design notes 1.20), the same rules on the
// client (show the door button?) and on the server (is this step valid?). Pure.
// Aboard, a receveur's position is in the bus's body frame (+Z forward, +X left); outside, it is
// in the world (x, z on the ground; yaw 0 faces +Z, π/2 faces +X).
import { clampToFloor, type VehicleInterior } from '../vehicles/index.ts';
import type { ReceveurConfig } from './config.schema.ts';

type DoorConfig = ReceveurConfig['door'];

/** What these rules read of a bus's synced pose: where it is, its rotation and velocity. */
export interface BusPose {
  readonly x: number;
  readonly z: number;
  readonly qx: number;
  readonly qy: number;
  readonly qz: number;
  readonly qw: number;
  readonly vx: number;
  readonly vz: number;
}

export interface DoorCheck {
  /** The receveur is in first person (they walk only there). */
  readonly firstPerson: boolean;
  /** Stepping back in (true) or out (false). */
  readonly outside: boolean;
  /** The bus's speed on the ground. Unit: m/s. */
  readonly busSpeed: number;
  /** From the receveur to the nearest door (nearestDoor, or doorDistanceOutside). Unit: meters. */
  readonly doorDistance: number;
}

export type DoorRefusal = 'notFirstPerson' | 'farFromDoor' | 'busMoving';

/** Why stepping out (or back in) is refused, or undefined if allowed. `slack`: lag (server). */
export function doorRefusal(
  check: DoorCheck,
  door: DoorConfig,
  slack = 0,
): DoorRefusal | undefined {
  if (!check.firstPerson) return 'notFirstPerson';
  if (!(check.doorDistance <= door.reachMeters + slack)) return 'farFromDoor';
  // Out only at a stop; back in also while it starts moving (catching the door)
  const limit = check.outside ? door.catchSpeedMetersPerSecond : door.stoppedSpeedMetersPerSecond;
  if (check.busSpeed > limit + (slack > 0 ? door.speedSlackMetersPerSecond : 0)) return 'busMoving';
  return undefined;
}

/** The bus's speed on the ground. Unit: m/s. */
export function busSpeed(bus: Pick<BusPose, 'vx' | 'vz'>): number {
  return Math.hypot(bus.vx, bus.vz);
}

/** The way the bus faces in the world (0: +Z, π/2: +X). Unit: radians. */
export function busYaw(bus: Pick<BusPose, 'qx' | 'qy' | 'qz' | 'qw'>): number {
  const fx = 2 * (bus.qx * bus.qz + bus.qw * bus.qy);
  const fz = 1 - 2 * (bus.qx * bus.qx + bus.qy * bus.qy);
  return Math.atan2(fx, fz);
}

/** A point on the bus's floor plan (body frame) on the world's ground plane. */
export function bodyToWorld(bus: BusPose, x: number, z: number): [number, number] {
  const yaw = busYaw(bus);
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  // Yaw turns +Z (forward) towards +X: x' = x cos + z sin, z' = z cos - x sin
  return [bus.x + x * cos + z * sin, bus.z + z * cos - x * sin];
}

/** A point of the world's ground plane on the bus's floor plan (body frame). */
export function worldToBody(bus: BusPose, x: number, z: number): [number, number] {
  const yaw = busYaw(bus);
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const dx = x - bus.x;
  const dz = z - bus.z;
  return [dx * cos - dz * sin, dz * cos + dx * sin];
}

export interface NearestDoor {
  readonly door: VehicleInterior['doors'][number];
  /** Unit: meters. */
  readonly distance: number;
}

/** The interior's door nearest to (x, z) on its floor plan; undefined if it has none. */
export function nearestDoor(
  interior: Pick<VehicleInterior, 'doors'>,
  x: number,
  z: number,
): NearestDoor | undefined {
  let best: NearestDoor | undefined;
  for (const door of interior.doors) {
    const distance = Math.hypot(door.position[0] - x, door.position[1] - z);
    if (!best || distance < best.distance) best = { door, distance };
  }
  return best;
}

/** Distance from a receveur outside at world (x, z) to the bus's nearest door. Unit: meters. */
export function doorDistanceOutside(
  interior: Pick<VehicleInterior, 'doors'>,
  bus: BusPose,
  x: number,
  z: number,
): number {
  const [bx, bz] = worldToBody(bus, x, z);
  return nearestDoor(interior, bx, bz)?.distance ?? Infinity;
}

export interface Place {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

/** Where a receveur lands outside when stepping out of this door: on the ground, facing out. */
export function stepOutPlace(
  bus: BusPose,
  door: VehicleInterior['doors'][number],
  cfg: DoorConfig,
): Place {
  const [ox, oz] = door.outward;
  const [x, z] = bodyToWorld(
    bus,
    door.position[0] + ox * cfg.outsideMeters,
    door.position[1] + oz * cfg.outsideMeters,
  );
  return { x, z, yaw: wrap(busYaw(bus) + Math.atan2(ox, oz)) };
}

/** Where a receveur lands aboard when stepping in through this door: on the floor, facing in. */
export function stepInPlace(
  interior: Pick<VehicleInterior, 'walkable'>,
  door: VehicleInterior['doors'][number],
): Place {
  const [ox, oz] = door.outward;
  const [x, z] = clampToFloor(interior, door.position[0], door.position[1]);
  return { x, z, yaw: Math.atan2(-ox, -oz) };
}

/**
 * Whether a receveur outside is being left behind this step: the bus drives (faster than
 * stopped) or they are farther than the leash from its door. Long enough, and they are put back
 * aboard (leftBehindSeconds).
 */
export function leftBehind(busSpeedNow: number, doorDistance: number, cfg: DoorConfig): boolean {
  return busSpeedNow > cfg.stoppedSpeedMetersPerSecond || doorDistance > cfg.leashMeters;
}

const TURN = Math.PI * 2;
function wrap(angle: number): number {
  return angle - TURN * Math.floor((angle + Math.PI) / TURN);
}
