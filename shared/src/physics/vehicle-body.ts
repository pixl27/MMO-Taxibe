// The vehicle as physics only (no graphics), shared by the client and the server. A Rapier rigid
// body for the chassis plus a ray-cast wheel controller, driven by the shared driving rules
// (steering, powertrain, arcade assists). Plain {x, y, z} math, so the server needs no Three.js.
import {
  antiRollForces,
  arcadeAssists,
  KMH_PER_MPS,
  nextSteer,
  powertrain,
  type DrivingConfig,
  type VehicleSpec,
  type WheelSuspension,
} from '../vehicles/index.ts';
import { dot, vec3, type Vec3 } from '../vehicles/vector.ts';
import { rotate, yawOf, yawQuat, type Quat } from './quat.ts';
import { RAPIER } from './rapier.ts';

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
  readonly position: Vec3;
  readonly quaternion: Quat;
}

/** Everything needed to put a vehicle back in the exact same motion (server → client). */
export interface VehicleSnapshot {
  readonly position: Vec3;
  readonly quaternion: Quat;
  /** Unit: m/s. */
  readonly linearVelocity: Vec3;
  /** Unit: rad/s. */
  readonly angularVelocity: Vec3;
  /** Front wheel angle; positive turns left. Unit: radians. */
  readonly steer: number;
}

export interface VehicleAxes {
  readonly right: Vec3;
  readonly up: Vec3;
  readonly forward: Vec3;
}

export interface VehicleBody {
  readonly chassis: RAPIER.RigidBody;
  readonly controller: RAPIER.DynamicRayCastVehicleController;
  readonly spec: VehicleSpec;
  /**
   * Changes how the vehicle drives (mass, engine, brakes, grip, suspension) without moving it,
   * e.g. after a part is fitted. Same vehicle: its dimensions must not change.
   */
  setSpec(spec: VehicleSpec): void;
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
  axes(): VehicleAxes;
  pose(): Pose;
  snapshot(): VehicleSnapshot;
  /** Puts the vehicle in the given state (e.g. the server's). */
  restore(state: VehicleSnapshot): void;
  /** Puts the vehicle somewhere else, standing still. */
  place(pose: Pose): void;
  /** Puts the vehicle back on its wheels: at the spawn, or where it is but lifted. */
  reset(atSpawn: boolean): void;
  dispose(): void;
}

const FRONT_WHEELS = [0, 1];
const REAR_WHEELS = [2, 3];
const Y_AXIS = 1;
const Z_AXIS = 2;
const STILL: Vec3 = vec3(0, 0, 0);

/** Principal inertia of a solid box. Unit: kg·m². */
function boxInertia(mass: number, [w, h, d]: readonly [number, number, number]): RAPIER.Vector3 {
  const k = mass / 12;
  return { x: k * (h * h + d * d), y: k * (w * w + d * d), z: k * (w * w + h * h) };
}

export function createVehicleBody(
  world: RAPIER.World,
  initialSpec: VehicleSpec,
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
  let spec = initialSpec;
  let w = spec.wheels;
  const { collisionSize: size, collisionCenter: center, centerOfMass: com } = spec.body;
  const collider = world.createCollider(
    RAPIER.ColliderDesc.cuboid(size[0] / 2, size[1] / 2, size[2] / 2).setTranslation(
      center[0],
      center[1],
      center[2],
    ),
    chassis,
  );

  const controller = world.createVehicleController(chassis);
  controller.indexUpAxis = Y_AXIS;
  controller.setIndexForwardAxis = Z_AXIS;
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
  });
  /** Gives the body and wheels the values of `spec` that can change while it drives. */
  const applySpec = (): void => {
    const { mass } = spec.performance;
    collider.setMassProperties(
      mass,
      // The centre of mass is given in the body frame; the collider frame is offset by `center`
      { x: com[0] - center[0], y: com[1] - center[1], z: com[2] - center[2] },
      boxInertia(mass, size),
      { x: 0, y: 0, z: 0, w: 1 },
    );
    chassis.recomputeMassPropertiesFromColliders();
    mounts.forEach((_, i) => {
      controller.setWheelSuspensionStiffness(i, w.suspensionStiffness);
      controller.setWheelSuspensionCompression(i, w.dampingCompression);
      controller.setWheelSuspensionRelaxation(i, w.dampingRelaxation);
      controller.setWheelMaxSuspensionForce(i, mass * w.maxSuspensionForcePerKg);
      controller.setWheelFrictionSlip(i, w.grip);
    });
  };
  applySpec();
  const driven = spec.performance.drive === 'rear' ? REAR_WHEELS : FRONT_WHEELS;

  let steer = 0;
  const readAxes = (): VehicleAxes => {
    const r = chassis.rotation();
    return {
      right: rotate(r, vec3(1, 0, 0)),
      up: rotate(r, vec3(0, 1, 0)),
      forward: rotate(r, vec3(0, 0, 1)),
    };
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
    get spec() {
      return spec;
    },
    setSpec(next) {
      spec = next;
      w = next.wheels;
      applySpec();
    },
    get steerAngle() {
      return steer;
    },
    speedKmh: () => dot(chassis.linvel(), readAxes().forward) * KMH_PER_MPS,
    lateralSpeed: () => dot(chassis.linvel(), readAxes().right),
    groundedWheels,
    axes: readAxes,
    pose: () => ({ position: chassis.translation(), quaternion: chassis.rotation() }),
    snapshot: () => ({
      position: chassis.translation(),
      quaternion: chassis.rotation(),
      linearVelocity: chassis.linvel(),
      angularVelocity: chassis.angvel(),
      steer,
    }),
    restore(state) {
      chassis.setTranslation(state.position, true);
      chassis.setRotation(state.quaternion, true);
      chassis.setLinvel(state.linearVelocity, true);
      chassis.setAngvel(state.angularVelocity, true);
      steer = state.steer;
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
          linearVelocity: chassis.linvel(),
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
    place(pose) {
      body.restore({ ...pose, linearVelocity: STILL, angularVelocity: STILL, steer: 0 });
    },
    reset(atSpawn) {
      if (atSpawn) {
        body.place(spawn);
        return;
      }
      const t = chassis.translation();
      body.place({
        position: vec3(t.x, t.y + cfg.reset.liftHeight, t.z),
        quaternion: yawQuat(yawOf(chassis.rotation())),
      });
    },
    dispose() {
      world.removeVehicleController(controller);
      world.removeRigidBody(chassis);
    },
  };
  return body;
}
