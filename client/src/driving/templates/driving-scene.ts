// Template: how a driving scene is put together, without saying which level or vehicle.
// Level + player vehicle + camera + input, one physics world, and the events other modules
// follow (telemetry for the HUD and sounds, hits, touch controls).
import { Vector3, type Scene } from 'three';
import {
  driveControl,
  vehicleImpact,
  vehicleSpawned,
  vehicleTelemetry,
  type DrivingConfig,
  type EventBus,
  type VehicleSpec,
} from '@taxibe/shared';
import { RAPIER } from '../atoms/physics.ts';
import { setPlayerVehicle } from '../atoms/player-vehicle.ts';
import { createDriveInput } from '../molecules/drive-input.ts';
import { attachKeyboard } from '../molecules/keyboard-source.ts';
import { attachLook } from '../molecules/look-input.ts';
import type { Pose, VehicleControls } from '../molecules/vehicle-body.ts';
import { createChaseCamera, type RayHit } from '../organisms/chase-camera.ts';
import type { Level } from '../organisms/level.ts';
import { createVehicle, type VehicleModels } from '../organisms/vehicle.ts';
import type { RenderWorld } from '../../render/index.ts';

export interface DrivingSceneParts {
  readonly render: RenderWorld;
  readonly world: RAPIER.World;
  readonly events: EventBus;
  readonly cfg: DrivingConfig;
  /** Builds the level in this scene's render scene and physics world. */
  readonly level: (scene: Scene, world: RAPIER.World) => Level;
  readonly vehicle: {
    readonly spec: VehicleSpec;
    readonly models: VehicleModels;
    readonly spawn: Pose;
  };
}

export interface DrivingScene {
  /** One game step: input, then physics in `cfg.physics.substeps` substeps. */
  fixedUpdate(stepSeconds: number): void;
  dispose(): void;
}

export function createDrivingScene(p: DrivingSceneParts): DrivingScene {
  const { render, world, events, cfg } = p;
  const level = p.level(render.scene, world);
  const vehicle = createVehicle({
    world,
    scene: render.scene,
    level,
    spec: p.vehicle.spec,
    models: p.vehicle.models,
    spawn: p.vehicle.spawn,
    cfg,
    onImpact: (strength) => events.emit(vehicleImpact, { strength }),
  });

  const input = createDriveInput();
  const detachKeyboard = attachKeyboard(input, cfg.keyboard);
  const offTouch = events.on(driveControl, ({ action, pressed }) =>
    input.set('touch', action, pressed),
  );

  const direction = new Vector3();
  const rayHit: RayHit = (from, to) => {
    const length = direction.subVectors(to, from).length();
    if (length === 0) return null;
    direction.divideScalar(length);
    const ray = new RAPIER.Ray(from, direction);
    const hit = world.castRay(
      ray,
      length,
      true,
      undefined,
      undefined,
      undefined,
      vehicle.body.chassis,
    );
    return hit ? new Vector3().copy(from).addScaledVector(direction, hit.timeOfImpact) : null;
  };
  const camera = createChaseCamera(
    render.camera,
    cfg.camera,
    p.vehicle.spec.body.cabCameraPosition,
    rayHit,
  );
  const detachLook = attachLook(render.canvas, cfg.camera, {
    look: (dYaw, dPitch) => camera.look(dYaw, dPitch),
    zoom: (dir) => camera.zoom(dir),
    recenter: () => camera.recenter(),
  });

  const offRender = render.onBeforeRender((frameSeconds, alpha) => {
    if (input.consumePress('camera')) camera.nextMode();
    vehicle.sync(alpha);
    const telemetry = vehicle.telemetry();
    camera.update(frameSeconds, vehicle.object, telemetry.speedKmh);
    render.setFocus(vehicle.object.position);
    events.emit(vehicleTelemetry, telemetry);
  });

  setPlayerVehicle({ object: vehicle.object, spec: p.vehicle.spec });
  events.emit(vehicleSpawned, {
    vehicleId: p.vehicle.spec.id,
    nameKey: p.vehicle.spec.nameKey,
    maxSpeedKmh: p.vehicle.spec.performance.maxSpeedKmh,
    redlineRpm: p.vehicle.spec.gearbox.redlineRpm,
  });

  return {
    fixedUpdate(stepSeconds) {
      if (input.consumePress('reset')) vehicle.reset(false);
      const controls: VehicleControls = {
        steer: input.steer(),
        throttle: Number(input.held('forward')),
        brake: Number(input.held('back')),
        handbrake: input.held('handbrake'),
      };
      const substep = stepSeconds / cfg.physics.substeps;
      world.timestep = substep;
      for (let i = 0; i < cfg.physics.substeps; i++) {
        vehicle.body.step(controls, substep);
        world.step();
        vehicle.afterSubstep(substep);
      }
      vehicle.afterStep(controls, stepSeconds);
    },
    dispose() {
      setPlayerVehicle(undefined);
      offRender();
      detachLook();
      offTouch();
      detachKeyboard();
      vehicle.dispose();
      level.dispose();
      world.free();
    },
  };
}
