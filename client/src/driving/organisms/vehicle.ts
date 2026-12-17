// Organism: the player's vehicle. Physics body + body model + four wheels, plus what the rest of
// the game reads from it: gearbox (engine rpm), tyre squeal, hits, and the self-reset when it
// falls off the world or stays on its roof.
import { Group, Quaternion, Vector3, type Object3D, type Scene } from 'three';
import {
  initialGearbox,
  skidAmount,
  stepGearbox,
  type DrivingConfig,
  type GearboxState,
  type PoseFields,
  type VehicleSpec,
  type VehicleTelemetry,
} from '@taxibe/shared';
import {
  createSelfReset,
  createVehicleBody,
  type Pose,
  type RAPIER,
  type VehicleBody,
  type VehicleControls,
} from '@taxibe/shared/physics';
import { placeModel } from '../atoms/model.ts';
import { yawOf } from '../atoms/yaw.ts';
import { createWheelVisual, type WheelVisual } from '../molecules/wheel-visual.ts';
import type { GLTF } from '../../render/index.ts';
import type { Level } from './level.ts';

export interface VehicleModels {
  readonly body: GLTF;
  readonly wheel: GLTF;
}

export interface Vehicle {
  readonly body: VehicleBody;
  /** The visible vehicle, smoothly placed between physics steps. */
  readonly object: Object3D;
  /** After each physics substep: detects hits. */
  afterSubstep(dt: number): void;
  /**
   * After each game step: gearbox, squeal, self-reset. When not `live` (online prediction
   * replaying steps after a server correction), only the self-reset, like the server.
   */
  afterStep(controls: VehicleControls, dt: number, live?: boolean): void;
  /** Once per frame: places the visible vehicle `alpha` (0 to 1) of the way to the latest step. */
  sync(alpha: number): void;
  /** Once per frame, online: places the visible vehicle at the predicted, smoothed pose. */
  place(pose: PoseFields): void;
  telemetry(): VehicleTelemetry;
  reset(atSpawn: boolean): void;
  /** Puts it somewhere else, standing still. */
  moveTo(pose: Pose): void;
  dispose(): void;
}

export interface VehicleOptions {
  readonly world: RAPIER.World;
  readonly scene: Scene;
  readonly level: Level;
  readonly spec: VehicleSpec;
  readonly models: VehicleModels;
  readonly spawn: Pose;
  readonly cfg: DrivingConfig;
  /** Called when the vehicle hits something; strength 0 to 1. */
  readonly onImpact: (strength: number) => void;
}

export function createVehicle(o: VehicleOptions): Vehicle {
  const { spec, cfg } = o;
  const body = createVehicleBody(o.world, spec, o.spawn, cfg);

  const object = new Group();
  object.name = 'PlayerVehicle';
  const model = placeModel(o.models.body, { cast: true, receive: true });
  model.position.y = spec.bodyOffsetY;
  object.add(model);
  const wheels: WheelVisual[] = [];
  for (let i = 0; i < body.controller.numWheels(); i++) {
    const leftSide = (body.controller.wheelChassisConnectionPointCs(i)?.x ?? 0) > 0;
    const wheelModel = placeModel(o.models.wheel, { cast: true, receive: false });
    const wheel = createWheelVisual(wheelModel, leftSide);
    wheels.push(wheel);
    object.add(wheel.object);
  }
  o.scene.add(object);

  // Poses at the last two game steps, for smooth movement between them
  const previous = { position: new Vector3(), quaternion: new Quaternion() };
  const current = { position: new Vector3(), quaternion: new Quaternion() };
  const readPose = (): void => {
    const pose = body.pose();
    current.position.copy(pose.position);
    current.quaternion.copy(pose.quaternion);
  };
  const keepPose = (): void => {
    previous.position.copy(current.position);
    previous.quaternion.copy(current.quaternion);
  };
  const selfReset = createSelfReset(cfg);
  let gearbox: GearboxState = initialGearbox(spec);
  let skid = 0;
  let pedals = { brake: 0, handbrake: false };
  let offroad = false;
  let quietFor = 0;
  let cooldown = 0;
  const lastVelocity = new Vector3();
  const velocity = new Vector3();

  const snap = (): void => {
    readPose();
    keepPose();
    lastVelocity.set(0, 0, 0);
    quietFor = cfg.impact.spawnQuietSeconds;
  };

  const vehicle: Vehicle = {
    body,
    object,
    afterSubstep(dt) {
      const v = body.chassis.linvel();
      velocity.set(v.x, v.y, v.z);
      const change = velocity.distanceTo(lastVelocity);
      lastVelocity.copy(velocity);
      quietFor = Math.max(0, quietFor - dt);
      cooldown = Math.max(0, cooldown - dt);
      if (change > cfg.impact.minDeltaV && quietFor === 0 && cooldown === 0) {
        cooldown = cfg.impact.cooldownSeconds;
        o.onImpact(Math.min(1, change / cfg.impact.fullDeltaV));
      }
    },
    afterStep(controls, dt, live = true) {
      if (!live) {
        selfReset.check(body, dt);
        return;
      }
      keepPose();
      readPose();
      const speedKmh = body.speedKmh();
      const reversing = speedKmh < -cfg.controls.reverseSwitchSpeedKmh;
      gearbox = stepGearbox(
        gearbox,
        { speedKmh, throttle: reversing ? controls.brake : controls.throttle },
        dt,
        body.spec, // not `spec`: fitted parts change it
        cfg.gearbox,
      );
      pedals = { brake: controls.brake, handbrake: controls.handbrake };
      offroad = false;
      for (let i = 0; i < body.controller.numWheels(); i++) {
        if (o.level.isOffroad(body.controller.wheelGroundObject(i))) offroad = true;
      }
      skid = skidAmount(
        {
          speedKmh,
          lateralSpeed: body.lateralSpeed(),
          handbrake: controls.handbrake,
          brake: controls.brake,
          grounded: body.groundedWheels() > 0,
          offroad,
        },
        cfg.skid,
      );
      // Self-reset: fell off the world, or stuck on the side or roof
      if (selfReset.check(body, dt)) snap();
    },
    sync(alpha) {
      object.position.lerpVectors(previous.position, current.position, alpha);
      object.quaternion.slerpQuaternions(previous.quaternion, current.quaternion, alpha);
      wheels.forEach((wheel, i) => wheel.update(body.controller, i));
    },
    place(pose) {
      object.position.set(pose.x, pose.y, pose.z);
      object.quaternion.set(pose.qx, pose.qy, pose.qz, pose.qw);
      wheels.forEach((wheel, i) => wheel.update(body.controller, i));
    },
    telemetry: () => ({
      speedKmh: body.speedKmh(),
      gear: gearbox.gear,
      rpm: gearbox.rpm,
      load: gearbox.load,
      shifting: gearbox.shiftTimer > 0,
      skid,
      ...pedals,
      grounded: body.groundedWheels() > 0,
      offroad,
      position: [object.position.x, object.position.y, object.position.z],
      yaw: yawOf(object.quaternion),
    }),
    reset(atSpawn) {
      body.reset(atSpawn);
      selfReset.clear();
      snap();
    },
    moveTo(pose) {
      body.place(pose);
      selfReset.clear();
      snap();
    },
    dispose() {
      o.scene.remove(object);
      body.dispose();
    },
  };
  snap();
  return vehicle;
}
