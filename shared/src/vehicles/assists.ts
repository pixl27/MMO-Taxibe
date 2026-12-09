// Arcade assists (Forza style): keep the vehicle upright and planted, and make it go where the
// player steers. Returns a force and a torque to apply to the chassis this step.
import type { DrivingConfig } from './config.schema.ts';
import type { VehicleSpec } from './data.schema.ts';
import { add, cross, dot, lengthSq, scale, sub, UP, ZERO, type Vec3 } from './vector.ts';

export interface ChassisState {
  /** Body axes in world space: right (+X), up (+Y), forward (+Z). */
  readonly right: Vec3;
  readonly up: Vec3;
  readonly forward: Vec3;
  /** Unit: m/s. */
  readonly linearVelocity: Vec3;
  /** Unit: rad/s. */
  readonly angularVelocity: Vec3;
  readonly groundedWheels: number;
  /** Current wheel angle; positive turns left. Unit: radians. */
  readonly steer: number;
  readonly handbrake: boolean;
}

export interface AssistOutput {
  /** Unit: newtons. */
  readonly force: Vec3;
  /** Unit: newton-meters. */
  readonly torque: Vec3;
}

export function arcadeAssists(
  s: ChassisState,
  spec: VehicleSpec,
  cfg: DrivingConfig['assists'],
): AssistOutput {
  const mass = spec.performance.mass;
  const { stability, downforce, slideAssist, yawAssist } = spec.assists;
  // Anti-rollover: always pull the roof back up (also in the air, so it lands on its wheels)
  const tiltAxis = cross(s.up, UP);
  const tiltRate = sub(s.angularVelocity, scale(s.up, dot(s.angularVelocity, s.up)));
  let torque = scale(
    sub(
      scale(tiltAxis, stability * cfg.stabilityGain),
      scale(tiltRate, stability * cfg.stabilityDamping),
    ),
    mass,
  );
  if (s.groundedWheels < cfg.minGroundedWheels) return { force: ZERO, torque };

  const v = s.linearVelocity;
  // Downforce grows with speed squared
  let force = scale(s.up, -downforce * lengthSq(v));
  // Remove most of the sideways slide, except when drifting with the handbrake
  if (!s.handbrake) force = add(force, scale(s.right, -dot(v, s.right) * mass * slideAssist));
  // Yaw assist: steer towards the turn rate of a perfect car (bicycle model)
  const wheelbase = spec.wheels.frontAxleZ - spec.wheels.rearAxleZ;
  const targetYawRate = (dot(v, s.forward) * Math.tan(s.steer)) / wheelbase;
  const yawRate = dot(s.angularVelocity, s.up);
  const strength = yawAssist * (s.handbrake ? cfg.handbrakeYawFactor : 1);
  torque = add(torque, scale(s.up, (targetYawRate - yawRate) * mass * strength));
  return { force, torque };
}

/** True when the vehicle is on its side or roof and nearly stopped. */
export function isFlipped(up: Vec3, speed: number, cfg: DrivingConfig['assists']): boolean {
  return dot(up, UP) < cfg.flipUpDot && speed < cfg.flipMaxSpeed;
}
