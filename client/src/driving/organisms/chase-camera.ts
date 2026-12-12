// Organism: the driving camera, three modes (C key): chase, cab (driver's seat) and far.
// Mouse or finger look; in chase modes it swings back behind the vehicle after a moment, and it
// is pulled in front of hills and walls instead of going through them. Speed widens the view and
// shakes it a little (atoms/speed-feel.ts), unless the player asked the system for less motion.
import { MathUtils, Vector3, type Object3D, type PerspectiveCamera } from 'three';
import type { DrivingConfig } from '@taxibe/shared';
import { ease, shakeAt, speedAmount } from '../atoms/speed-feel.ts';

export const CAMERA_MODES = ['chase', 'cab', 'far'] as const;
export type CameraMode = (typeof CAMERA_MODES)[number];

/** First hit point between two points, ignoring the player's vehicle, or null. */
export type RayHit = (from: Vector3, to: Vector3) => Vector3 | null;

export interface ChaseCamera {
  readonly mode: CameraMode;
  look(dYaw: number, dPitch: number): void;
  zoom(direction: number): void;
  recenter(): void;
  nextMode(): void;
  /** Places the camera for this frame. */
  update(dt: number, target: Object3D, speedKmh: number): void;
  /** Gives the camera back as it was, when something else is going to place it. */
  release(): void;
}

const UP = new Vector3(0, 1, 0);

/** Interpolates between two angles the short way round. */
function lerpAngle(from: number, to: number, t: number): number {
  const diff = MathUtils.euclideanModulo(to - from + Math.PI, Math.PI * 2) - Math.PI;
  return from + diff * t;
}

export function createChaseCamera(
  camera: PerspectiveCamera,
  cfg: DrivingConfig['camera'],
  cabPosition: readonly number[],
  rayHit: RayHit,
): ChaseCamera {
  camera.fov = cfg.fovDegrees;
  camera.near = cfg.near;
  camera.far = cfg.far;
  camera.updateProjectionMatrix();

  let modeIndex = 0;
  let distance = cfg.chaseDistance;
  let yaw = 0;
  let pitch = 0;
  let idle = 0;
  let placed = false;
  let speedFeel = 0;
  let seconds = 0;
  const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const cab = new Vector3(cabPosition[0], cabPosition[1], cabPosition[2]);
  const v = {
    right: new Vector3(),
    up: new Vector3(),
    forward: new Vector3(),
    flat: new Vector3(),
    eye: new Vector3(),
    aim: new Vector3(),
    pivot: new Vector3(),
    goal: new Vector3(),
  };

  const setFov = (fov: number): void => {
    if (Math.abs(camera.fov - fov) < 0.01) return;
    camera.fov = fov;
    camera.updateProjectionMatrix();
  };

  const placeCab = (target: Object3D): void => {
    v.up.copy(UP).applyQuaternion(target.quaternion);
    v.eye.copy(cab).applyMatrix4(target.matrixWorld);
    v.forward.set(0, 0, 1).applyQuaternion(target.quaternion).applyAxisAngle(v.up, yaw);
    v.right.crossVectors(v.forward, v.up).normalize();
    v.forward.applyAxisAngle(v.right, pitch * cfg.cabPitchFactor);
    v.aim
      .copy(v.eye)
      .addScaledVector(v.forward, cfg.cabLookAhead)
      .addScaledVector(v.up, -cfg.cabLookDown);
    camera.position.copy(v.eye);
    camera.up.copy(v.up);
    camera.lookAt(v.aim);
  };

  const placeChase = (dt: number, target: Object3D, speedKmh: number, far: boolean): void => {
    if (idle > cfg.recenterDelaySeconds && Math.abs(speedKmh) > cfg.recenterMinSpeedKmh) {
      const t = Math.min(1, dt * cfg.recenterRate);
      yaw = lerpAngle(yaw, 0, t);
      pitch = MathUtils.lerp(pitch, 0, t);
    }
    const dist = distance * (far ? cfg.farDistanceFactor : 1);
    const elevation = MathUtils.clamp(
      (far ? cfg.farPitch : cfg.chasePitch) - pitch,
      cfg.pitchMin,
      cfg.pitchMax,
    );
    v.forward.set(0, 0, 1).applyQuaternion(target.quaternion);
    v.flat.set(-v.forward.x, 0, -v.forward.z).normalize().applyAxisAngle(UP, yaw);
    v.pivot.copy(target.position).addScaledVector(UP, cfg.pivotHeight);
    v.goal
      .copy(v.flat)
      .multiplyScalar(Math.cos(elevation) * dist)
      .addScaledVector(UP, Math.sin(elevation) * dist)
      .add(v.pivot);
    const hit = rayHit(v.pivot, v.goal);
    if (hit) {
      const back = v.aim.subVectors(v.pivot, v.goal).normalize();
      v.goal
        .copy(hit)
        .addScaledVector(back, cfg.collisionPadding)
        .addScaledVector(UP, cfg.collisionLift);
    }
    const follow = MathUtils.lerp(cfg.followRate, cfg.speedFeel.followRate, speedFeel);
    // Taken somewhere else (respawn, speed road): go there at once instead of flying across
    const near = camera.position.distanceTo(v.goal) < cfg.snapDistance;
    if (placed && near) camera.position.lerp(v.goal, Math.min(1, dt * follow));
    else camera.position.copy(v.goal);
    camera.up.copy(UP);
    camera.lookAt(v.pivot);
  };

  return {
    get mode() {
      return CAMERA_MODES[modeIndex] ?? 'chase';
    },
    look(dYaw, dPitch) {
      yaw = MathUtils.euclideanModulo(yaw - dYaw + Math.PI, Math.PI * 2) - Math.PI;
      pitch = MathUtils.clamp(pitch - dPitch, -cfg.lookPitchLimit, cfg.lookPitchLimit);
      idle = 0;
    },
    zoom(direction) {
      distance = MathUtils.clamp(
        distance + direction * cfg.zoomStep,
        cfg.chaseDistanceMin,
        cfg.chaseDistanceMax,
      );
    },
    recenter() {
      yaw = 0;
      pitch = 0;
    },
    nextMode() {
      modeIndex = (modeIndex + 1) % CAMERA_MODES.length;
      yaw = 0;
      pitch = 0;
      placed = false;
    },
    update(dt, target, speedKmh) {
      idle += dt;
      target.updateMatrixWorld();
      seconds += dt;
      const wanted = calm?.matches ? 0 : speedAmount(speedKmh, cfg.speedFeel);
      speedFeel = ease(speedFeel, wanted, cfg.speedFeel.easeRate, dt);
      setFov(cfg.fovDegrees + cfg.speedFeel.fovDegrees * speedFeel);
      const mode = CAMERA_MODES[modeIndex];
      if (mode === 'cab') placeCab(target);
      else placeChase(dt, target, speedKmh, mode === 'far');
      placed = true;
      // After lookAt, which starts from a straight view each frame: shakes can't add up
      const shake = shakeAt(seconds, speedFeel, cfg.speedFeel);
      camera.rotateX(shake.pitch);
      camera.rotateZ(shake.roll);
    },
    release() {
      speedFeel = 0;
      placed = false;
      setFov(cfg.fovDegrees);
    },
  };
}
