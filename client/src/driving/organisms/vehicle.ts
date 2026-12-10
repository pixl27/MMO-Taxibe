// Organism: the player's vehicle. Physics body + body model + four wheels, plus what the rest of
// the game reads from it: gearbox (engine rpm), tyre squeal, hits, and the self-reset when it
// falls off the world or stays on its roof.
import { Group, Quaternion, Vector3, type Object3D, type Scene } from 'three';
import {
  initialGearbox,
  isFlipped,
  skidAmount,
  stepGearbox,
  type DrivingConfig,
  type GearboxState,
  type VehicleSpec,
  type VehicleTelemetry,
} from '@taxibe/shared';
import { placeModel } from '../atoms/model.ts';
import type { RAPIER } from '../atoms/physics.ts';
import {
  createVehicleBody,
  type Pose,
  type VehicleBody,
  type VehicleControls,
} from '../molecules/vehicle-body.ts';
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
  /** After each game step: gearbox, squeal, self-reset. */
  afterStep(controls: VehicleControls, dt: number): void;
  /** Once per frame: places the visible vehicle `alpha` (0 to 1) of the way to the latest step. */
  sync(alpha: number): void;
  telemetry(): VehicleTelemetry;
  reset(atSpawn: boolean): void;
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

export function spawnPose(position: readonly number[], yaw: number): Pose {
  return {
    position: new Vector3(position[0], position[1], position[2]),
    quaternion: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw),
  };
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
  let previous = body.pose();
  let current = previous;
  let gearbox: GearboxState = initialGearbox(spec);
  let skid = 0;
  let offroad = false;
  let flippedFor = 0;
  let quietFor = 0;
  let cooldown = 0;
  const lastVelocity = new Vector3();
  const velocity = new Vector3();

  const snap = (): void => {
    current = body.pose();
    previous = current;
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
    afterStep(controls, dt) {
      previous = current;
      current = body.pose();
      const speedKmh = body.speedKmh();
      const reversing = speedKmh < -cfg.controls.reverseSwitchSpeedKmh;
      gearbox = stepGearbox(
        gearbox,
        { speedKmh, throttle: reversing ? controls.brake : controls.throttle },
        dt,
        spec,
        cfg.gearbox,
      );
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
      if (current.position.y < cfg.reset.fallHeight) {
        vehicle.reset(true);
        return;
      }
      const v = body.chassis.linvel();
      const stuck = isFlipped(body.axes().up, Math.hypot(v.x, v.y, v.z), cfg.assists);
      flippedFor = stuck ? flippedFor + dt : 0;
      if (flippedFor > cfg.assists.flipSeconds) vehicle.reset(false);
    },
    sync(alpha) {
      object.position.lerpVectors(previous.position, current.position, alpha);
      object.quaternion.slerpQuaternions(previous.quaternion, current.quaternion, alpha);
      wheels.forEach((wheel, i) => wheel.update(body.controller, i));
    },
    telemetry: () => ({
      speedKmh: body.speedKmh(),
      gear: gearbox.gear,
      rpm: gearbox.rpm,
      load: gearbox.load,
      shifting: gearbox.shiftTimer > 0,
      skid,
      grounded: body.groundedWheels() > 0,
      offroad,
      position: [object.position.x, object.position.y, object.position.z],
    }),
    reset(atSpawn) {
      body.reset(atSpawn);
      flippedFor = 0;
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
