// Atom: from a bus's body frame (meters, +Z forward, +X left, as its synced pose) to the world.
import { Quaternion, Vector3 } from 'three';
import type { PoseFields } from '@taxibe/shared';

/** The bus pose as a three.js quaternion (written into `out`). */
export function busRotation(pose: PoseFields, out: Quaternion): Quaternion {
  return out.set(pose.qx, pose.qy, pose.qz, pose.qw);
}

/** A point of the bus's body frame in the world (written into `out`). */
export function busPointToWorld(
  pose: PoseFields,
  x: number,
  y: number,
  z: number,
  rotation: Quaternion,
  out: Vector3,
): Vector3 {
  return out
    .set(x, y, z)
    .applyQuaternion(busRotation(pose, rotation))
    .add({ x: pose.x, y: pose.y, z: pose.z });
}
