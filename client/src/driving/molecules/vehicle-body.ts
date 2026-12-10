// Molecule: the vehicle as physics only (no graphics), so it can be tested alone. A Rapier rigid
// body for the chassis plus a ray-cast wheel controller, driven by the shared driving rules
// (steering, powertrain, arcade assists).
import { Quaternion, Vector3 } from 'three';
import {
  antiRollForces,
  arcadeAssists,
  KMH_PER_MPS,
  nextSteer,
  powertrain,
  type DrivingConfig,
  type VehicleSpec,
  type WheelSuspension,
} from '@taxibe/shared';
import { RAPIER } from '../atoms/physics.ts';

export interface VehicleControls {
  /** 1 (left) to -1 (right). */
  readonly steer: number;
  /** 0 to 1. */
  readonly throttle: number;
  /** 0 to 1. */
  readonly brake: number;
  readonly handbrake: boolean;
}

export interface Pose {
  readonly position: Vector3;
  readonly quaternion: Quaternion;
}

export interface VehicleBody {
  readonly chassis: RAPIER.RigidBody;
  readonly controller: RAPIER.DynamicRayCastVehicleController;
  readonly spec: VehicleSpec;
  /** Current front wheel angle; positive turns left. Unit: radians. */
  readonly steerAngle: number;
  /** One physics substep: wheel forces, assists, suspension. Call before world.step(). */
  step(controls: VehicleControls, dt: number): void;
  /** Signed: negative when reversing. Unit: km/h. */
  speedKmh(): number;
  /** Sideways speed. Unit: m/s. */
  lateralSpeed(): number;
  groundedWheels(): number;
  /** World-space right (+X), up (+Y) and forward (+Z) axes of the body. */
  axes(): { right: Vector3; up: Vector3; forward: Vector3 };
  pose(): Pose;
  /** Puts the vehicle back on its wheels: at the spawn, or where it is but lifted. */
  reset(atSpawn: boolean): void;
  dispose(): void;
}

const FRONT_WHEELS = [0, 1];
const REAR_WHEELS = [2, 3];
const Y_AXIS = 1;
const Z_AXIS = 2;

/** Principal inertia of a solid box. Unit: kg·m². */
function boxInertia(mass: number, [w, h, d]: readonly [number, number, number]): RAPIER.Vector3 {
  const k = mass / 12;
  return { x: k * (h * h + d * d), y: k * (w * w + d * d), z: k * (w * w + h * h) };
}

export function createVehicleBody(
  world: RAPIER.World,
  spec: VehicleSpec,
  spawn: Pose,
  cfg: Pick<DrivingConfig, 'controls' | 'assists' | 'reset' | 'physics'>,
): VehicleBody {
  const chassis = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(spawn.position.x, spawn.position.y, spawn.position.z)
      .setRotation(spawn.quaternion)
      .setCanSleep(false)
      .setCcdEnabled(true),
  );
  const { collisionSize: size, collisionCenter: center, centerOfMass: com } = spec.body;
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(size[0] / 2, size[1] / 2, size[2] / 2)
      .setTranslation(center[0], center[1], center[2])
      .setMassProperties(
        spec.performance.mass,
        // The centre of mass is given in the body frame; the collider frame is offset by `center`
        { x: com[0] - center[0], y: com[1] - center[1], z: com[2] - center[2] },
        boxInertia(spec.performance.mass, size),
        { x: 0, y: 0, z: 0, w: 1 },
      ),
    chassis,
  );

  const controller = world.createVehicleController(chassis);
  controller.indexUpAxis = Y_AXIS;
  controller.setIndexForwardAxis = Z_AXIS;
  const w = spec.wheels;
  // Front left, front right, rear left, rear right (+X is the left side when facing +Z)
  const mounts = [
    { x: w.trackHalfWidth, z: w.frontAxleZ },
    { x: -w.trackHalfWidth, z: w.frontAxleZ },
    { x: w.trackHalfWidth, z: w.rearAxleZ },
    { x: -w.trackHalfWidth, z: w.rearAxleZ },
  ];
  mounts.forEach(({ x, z }, i) => {
    // Axle along -X makes +Z the rolling direction and positive steering turn left
    controller.addWheel(
      { x, y: w.mountY, z },
      { x: 0, y: -1, z: 0 },
      { x: -1, y: 0, z: 0 },
      w.suspensionRest,
      w.radius,
    );
    controller.setWheelMaxSuspensionTravel(i, w.suspensionTravel);
    controller.setWheelSuspensionStiffness(i, w.suspensionStiffness);
    controller.setWheelSuspensionCompression(i, w.dampingCompression);
    controller.setWheelSuspensionRelaxation(i, w.dampingRelaxation);
    controller.setWheelMaxSuspensionForce(i, spec.performance.mass * w.maxSuspensionForcePerKg);
    controller.setWheelFrictionSlip(i, w.grip);
  });
  const driven = spec.performance.drive === 'rear' ? REAR_WHEELS : FRONT_WHEELS;

  let steer = 0;
  const rotation = new Quaternion();
  const axes = { right: new Vector3(), up: new Vector3(), forward: new Vector3() };
  const readAxes = (): typeof axes => {
    const r = chassis.rotation();
    rotation.set(r.x, r.y, r.z, r.w);
    axes.right.set(1, 0, 0).applyQuaternion(rotation);
    axes.up.set(0, 1, 0).applyQuaternion(rotation);
    axes.forward.set(0, 0, 1).applyQuaternion(rotation);
    return axes;
  };
  const velocity = (): Vector3 => {
    const v = chassis.linvel();
    return new Vector3(v.x, v.y, v.z);
  };
  const groundedWheels = (): number =>
    mounts.reduce((count, _, i) => count + Number(controller.wheelIsInContact(i)), 0);
  const suspension = (i: number): WheelSuspension => ({
    grounded: controller.wheelIsInContact(i),
    compression: w.suspensionRest - (controller.wheelSuspensionLength(i) ?? w.suspensionRest),
    force: controller.wheelSuspensionForce(i) ?? 0,
  });
  // shortcut: the bar's load shift does not reach Rapier's tyre grip limit (it reads its own
  // spring force); replace with custom tyre forces if the handling needs load-sensitive grip.
  const applyAntiRoll = ([left, right]: readonly number[], stiffness: number, dt: number): void => {
    const forces = antiRollForces(suspension(left!), suspension(right!), stiffness);
    [left!, right!].forEach((i, side) => {
      const point = controller.wheelContactPoint(i);
      const normal = controller.wheelContactNormal(i);
      const impulse = forces[side]! * dt;
      if (!point || !normal || impulse === 0) return;
      chassis.applyImpulseAtPoint(
        { x: normal.x * impulse, y: normal.y * impulse, z: normal.z * impulse },
        point,
        true,
      );
    });
  };

  const body: VehicleBody = {
    chassis,
    controller,
    spec,
    get steerAngle() {
      return steer;
    },
    speedKmh: () => velocity().dot(readAxes().forward) * KMH_PER_MPS,
    lateralSpeed: () => velocity().dot(readAxes().right),
    groundedWheels,
    axes: readAxes,
    pose() {
      const t = chassis.translation();
      const r = chassis.rotation();
      return {
        position: new Vector3(t.x, t.y, t.z),
        quaternion: new Quaternion(r.x, r.y, r.z, r.w),
      };
    },
    step(controls, dt) {
      const speedKmh = body.speedKmh();
      steer = nextSteer(steer, controls.steer, speedKmh, dt, spec);
      const out = powertrain(speedKmh, controls, spec, cfg.controls);
      const handbrakeBrake = spec.performance.brakeForce * cfg.controls.handbrakeBrakeFactor;
      const handbrakeGrip = w.grip * cfg.controls.handbrakeGripFactor;
      for (const i of FRONT_WHEELS) {
        controller.setWheelSteering(i, steer);
        controller.setWheelBrake(i, out.brake);
      }
      for (const i of REAR_WHEELS) {
        controller.setWheelBrake(i, controls.handbrake ? handbrakeBrake : out.brake);
        controller.setWheelFrictionSlip(i, controls.handbrake ? handbrakeGrip : w.grip);
      }
      mounts.forEach((_, i) =>
        controller.setWheelEngineForce(i, driven.includes(i) ? out.engineForce : 0),
      );

      const a = readAxes();
      const { force, torque } = arcadeAssists(
        {
          right: a.right,
          up: a.up,
          forward: a.forward,
          linearVelocity: velocity(),
          angularVelocity: chassis.angvel(),
          groundedWheels: groundedWheels(),
          steer,
          handbrake: controls.handbrake,
        },
        spec,
        cfg.assists,
        cfg.physics.gravity,
      );
      chassis.applyImpulse({ x: force.x * dt, y: force.y * dt, z: force.z * dt }, true);
      chassis.applyTorqueImpulse({ x: torque.x * dt, y: torque.y * dt, z: torque.z * dt }, true);
      controller.updateVehicle(dt);
      applyAntiRoll(FRONT_WHEELS, w.antiRollFront, dt);
      applyAntiRoll(REAR_WHEELS, w.antiRollRear, dt);
    },
    reset(atSpawn) {
      let position = spawn.position.clone();
      let quaternion = spawn.quaternion.clone();
      if (!atSpawn) {
        const f = readAxes().forward;
        quaternion = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(f.x, f.z));
        const t = chassis.translation();
        position = new Vector3(t.x, t.y + cfg.reset.liftHeight, t.z);
      }
      chassis.setTranslation(position, true);
      chassis.setRotation(quaternion, true);
      chassis.setLinvel({ x: 0, y: 0, z: 0 }, true);
      chassis.setAngvel({ x: 0, y: 0, z: 0 }, true);
      steer = 0;
    },
    dispose() {
      world.removeVehicleController(controller);
      world.removeRigidBody(chassis);
    },
  };
  return body;
}
