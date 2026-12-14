// Organism: the receveur's first-person camera, at eye height where they stand in their bus,
// looking where they look, carried along with the bus.
import { Quaternion, Vector3, type PerspectiveCamera } from 'three';
import type { PoseFields } from '@taxibe/shared';
import { busPointToWorld, busRotation } from '../../passengers/index.ts';
import type { WalkPose } from '../molecules/walk.ts';

const UP = new Vector3(0, 1, 0);
const SIDE = new Vector3(1, 0, 0);

export interface FirstPersonCamera {
  /** `eyeY`: eye height in the bus's body frame. */
  place(bus: PoseFields, me: WalkPose, eyeY: number): void;
}

export function createFirstPersonCamera(camera: PerspectiveCamera): FirstPersonCamera {
  const rotation = new Quaternion();
  const turn = new Quaternion();
  const tilt = new Quaternion();
  return {
    place(bus, me, eyeY) {
      busPointToWorld(bus, me.x, eyeY, me.z, rotation, camera.position);
      // A camera looks down -Z: turn it half round to face the bus's +Z, then by the yaw,
      // then tilt it around its own side axis
      turn.setFromAxisAngle(UP, me.yaw + Math.PI);
      tilt.setFromAxisAngle(SIDE, me.pitch);
      camera.quaternion.copy(busRotation(bus, rotation)).multiply(turn).multiply(tilt);
      camera.up.copy(UP);
    },
  };
}
