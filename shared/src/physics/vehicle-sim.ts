// What the client and the server both do around the vehicle body each game step: turn the wire
// input into pedals, run the physics substeps, and put a fallen or flipped vehicle back on its
// wheels. Shared so the client's prediction replays exactly what the server ran.
import { isFlipped, type DrivingConfig } from '../vehicles/index.ts';
import { vec3, type Vec3 } from '../vehicles/vector.ts';
import { yawQuat } from './quat.ts';
import type { RAPIER } from './rapier.ts';
import type { Pose, VehicleBody, VehicleControls } from './vehicle-body.ts';

/** The driving part of one wire input (networking's MoveInput). */
export interface DriveCommand {
  /** -1 (full brake / reverse) to 1 (full throttle). */
  readonly throttle: number;
  /** -1 (full left) to 1 (full right). */
  readonly steer: number;
  readonly handbrake: boolean;
}

export function controlsFromCommand(command: DriveCommand): VehicleControls {
  return {
    // The body steers positive to the left
    steer: -command.steer,
    throttle: Math.max(0, command.throttle),
    brake: Math.max(0, -command.throttle),
    handbrake: command.handbrake,
  };
}

export function commandFromControls(controls: VehicleControls): DriveCommand {
  return {
    throttle: controls.throttle - controls.brake,
    steer: -controls.steer,
    handbrake: controls.handbrake,
  };
}

export function spawnPose(position: readonly number[], yaw: number): Pose {
  return { position: vec3(position[0]!, position[1]!, position[2]!), quaternion: yawQuat(yaw) };
}

/** `distance` meters behind `pose`, same heading (spreads players out at a shared spawn). */
export function behind(pose: Pose, yaw: number, distance: number): Pose {
  const p: Vec3 = pose.position;
  return {
    position: vec3(p.x - Math.sin(yaw) * distance, p.y, p.z - Math.cos(yaw) * distance),
    quaternion: pose.quaternion,
  };
}

export interface DrivenVehicle {
  readonly body: VehicleBody;
  readonly controls: VehicleControls;
}

/**
 * One game step of `stepSeconds` in `cfg.physics.substeps` substeps: every vehicle's forces,
 * then the world. `afterSubstep` runs after each world step (e.g. hit detection).
 */
export function stepVehicles(
  world: RAPIER.World,
  vehicles: readonly DrivenVehicle[],
  stepSeconds: number,
  cfg: Pick<DrivingConfig, 'physics'>,
  afterSubstep?: (dt: number) => void,
): void {
  const substep = stepSeconds / cfg.physics.substeps;
  world.timestep = substep;
  for (let i = 0; i < cfg.physics.substeps; i++) {
    for (const { body, controls } of vehicles) body.step(controls, substep);
    world.step();
    afterSubstep?.(substep);
  }
}

export interface SelfReset {
  /**
   * After each game step: puts the vehicle back at the spawn if it fell off the world, or on
   * its wheels if it stayed on its side or roof too long. Returns true if it reset it.
   */
  check(body: VehicleBody, dt: number): boolean;
  /** Forget the time spent flipped (after a manual reset). */
  clear(): void;
}

export function createSelfReset(cfg: Pick<DrivingConfig, 'reset' | 'assists'>): SelfReset {
  let flippedFor = 0;
  return {
    check(body, dt) {
      if (body.chassis.translation().y < cfg.reset.fallHeight) {
        body.reset(true);
        flippedFor = 0;
        return true;
      }
      const v = body.chassis.linvel();
      const stuck = isFlipped(body.axes().up, Math.hypot(v.x, v.y, v.z), cfg.assists);
      flippedFor = stuck ? flippedFor + dt : 0;
      if (flippedFor <= cfg.assists.flipSeconds) return false;
      body.reset(false);
      flippedFor = 0;
      return true;
    },
    clear() {
      flippedFor = 0;
    },
  };
}
