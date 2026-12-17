// Molecule: walking in first person, inside a bus on its walkable floor, or on open ground once
// stepped out of it (no floor given). Pure: the same input
// always gives the same place, so it can be tested and checked against the server's rule.
// Body frame: +Z forward, +X left; yaw 0 looks forward, π/2 looks left (+X).
import { clampToFloor, type VehicleInterior } from '@taxibe/shared';

export interface WalkPose {
  x: number;
  z: number;
  /** Radians, kept in (-π, π]. */
  yaw: number;
  /** Radians, up is positive. */
  pitch: number;
}

export interface WalkInput {
  /** 1 forward, -1 back. */
  readonly forward: number;
  /** 1 to the left, -1 to the right. */
  readonly strafe: number;
}

const TURN = Math.PI * 2;

/** An angle brought back to (-π, π]. */
export function wrapAngle(angle: number): number {
  const wrapped = angle - TURN * Math.floor((angle + Math.PI) / TURN);
  return wrapped === -Math.PI ? Math.PI : wrapped;
}

/** Turns the view; pitch stays within ±`pitchLimit`. */
export function look(pose: WalkPose, dYaw: number, dPitch: number, pitchLimit: number): void {
  pose.yaw = wrapAngle(pose.yaw + dYaw);
  pose.pitch = Math.max(-pitchLimit, Math.min(pitchLimit, pose.pitch + dPitch));
}

/** Walks for `dtSeconds` at `speed` (diagonals no faster), then stays on the floor (if any). */
export function walk(
  pose: WalkPose,
  input: WalkInput,
  dtSeconds: number,
  speed: number,
  interior: Pick<VehicleInterior, 'walkable'> | undefined,
): void {
  const length = Math.hypot(input.forward, input.strafe);
  if (length === 0) return;
  const step = (speed * dtSeconds) / Math.max(1, length);
  const sin = Math.sin(pose.yaw);
  const cos = Math.cos(pose.yaw);
  // Forward is (sin, cos); left is (cos, -sin)
  const x = pose.x + (input.forward * sin + input.strafe * cos) * step;
  const z = pose.z + (input.forward * cos - input.strafe * sin) * step;
  [pose.x, pose.z] = interior ? clampToFloor(interior, x, z) : [x, z];
}
