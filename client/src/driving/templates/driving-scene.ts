// Template: how a driving scene is put together, without saying which level or vehicle.
// Level + player vehicle + camera + input, one physics world, and the events other modules
// follow (telemetry for the HUD and sounds, hits, touch controls).
// Online (a level the server also runs): the vehicle is offered to Networking, which steps it
// with each input sent and corrects it from the server; this scene then only sends the input
// (moveIntentChanged), draws the predicted pose and the other players' vehicles.
// Riding (online, the local player has no vehicle of their own, e.g. a receveur in someone's
// bus): the scene hides its vehicle, stops stepping it and leaves the camera to the module of the
// player's role; it still draws every player's vehicle, the bus they ride in included, says so
// (ridingChanged) and reports where that bus is for the maps (playerLocated).
import { Vector3, type Scene } from 'three';
import {
  connectionStatusChanged,
  driveControl,
  driveInputBlocked,
  localVehicleOffered,
  moveIntentChanged,
  playerLocated,
  playersRendered,
  playerVehicleTuned,
  ridingChanged,
  vehicleImpact,
  vehicleSpawned,
  vehicleTelemetry,
  type DrivingConfig,
  type EventBus,
  type PlayerState,
  type PoseFields,
  type PredictedVehicle,
  type VehicleSpec,
} from '@taxibe/shared';
import {
  commandFromControls,
  controlsFromCommand,
  RAPIER,
  readStateFields,
  stepVehicles,
  type Pose,
  type VehicleControls,
} from '@taxibe/shared/physics';
import { setPlayerVehicle } from '../atoms/player-vehicle.ts';
import { yawOf } from '../atoms/yaw.ts';
import { createDriveInput } from '../molecules/drive-input.ts';
import { attachKeyboard } from '../molecules/keyboard-source.ts';
import { attachLook } from '../molecules/look-input.ts';
import { createChaseCamera, type RayHit } from '../organisms/chase-camera.ts';
import type { Level } from '../organisms/level.ts';
import { createRemoteVehicles } from '../organisms/remote-vehicles.ts';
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
  /** The server runs this level too: the vehicle can be driven online. */
  readonly online: boolean;
}

export interface DrivingScene {
  /** One game step: input, then physics in `cfg.physics.substeps` substeps. */
  fixedUpdate(stepSeconds: number): void;
  /** Puts the player's vehicle somewhere else; false if the server drives it or they ride. */
  moveVehicle(pose: Pose): boolean;
  dispose(): void;
}

const PARKED: VehicleControls = { steer: 0, throttle: 0, brake: 0, handbrake: true };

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

  let blocked = false;
  const offBlocked = events.on(driveInputBlocked, (value) => {
    blocked = value;
    input.clear(); // a key held when it changed must not stick
  });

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
    // While riding, the camera belongs to the player's role
    look: (dYaw, dPitch) => {
      if (!riding) camera.look(dYaw, dPitch);
    },
    zoom: (dir) => {
      if (!riding) camera.zoom(dir);
    },
    recenter: () => camera.recenter(),
  });

  // Online play: set while Networking drives the vehicle (attach)
  let attached = false;
  let riding = false;
  let localPose: PoseFields | undefined;
  const remotes = p.online
    ? createRemoteVehicles(
        render.scene,
        p.vehicle.spec,
        p.vehicle.models,
        render.camera,
        cfg.nameTags,
      )
    : undefined;
  const predicted: PredictedVehicle = {
    attach(online) {
      attached = online;
      localPose = undefined;
      if (!online) remotes?.update([]);
    },
    step(command, dt, live) {
      if (command.reset) vehicle.reset(false);
      const controls = controlsFromCommand(command);
      stepVehicles(world, [{ body: vehicle.body, controls }], dt, cfg, (substep) => {
        if (live) vehicle.afterSubstep(substep);
      });
      vehicle.afterStep(controls, dt, live);
    },
    adopt(player: Readonly<PlayerState>) {
      vehicle.body.restore(readStateFields(player));
    },
    pose() {
      const t = vehicle.body.chassis.translation();
      const r = vehicle.body.chassis.rotation();
      return { x: t.x, y: t.y, z: t.z, qx: r.x, qy: r.y, qz: r.z, qw: r.w };
    },
  };
  /** The driver's session id of the vehicle ridden in ('' while not riding or not seated yet). */
  let ridingBus = '';
  const located = { position: [0, 0, 0] as [number, number, number], yaw: 0 };
  const setRiding = (value: boolean, busId = ''): void => {
    if (riding === value && ridingBus === busId) return;
    if (riding !== value) {
      riding = value;
      vehicle.object.visible = !value;
      if (value) camera.release();
      if (!value && !attached) remotes?.update([]);
    }
    ridingBus = busId;
    events.emit(ridingChanged, value ? { busId } : null);
  };
  const offPlayers = events.on(playersRendered, ({ players }) => {
    const me = players.find((player) => player.local);
    if (me && !me.hasVehicle) setRiding(true, me.ridesWith);
    else setRiding(false);
    if (!attached && !riding) return;
    localPose = me;
    remotes?.update(players);
    const bus = ridingBus !== '' && players.find((player) => player.sessionId === ridingBus);
    if (bus) {
      located.position[0] = bus.x;
      located.position[1] = bus.y;
      located.position[2] = bus.z;
      located.yaw = yawOf({ x: bus.qx, y: bus.qy, z: bus.qz, w: bus.qw });
      events.emit(playerLocated, located);
    }
  });
  const offTuned = events.on(playerVehicleTuned, ({ spec }) => vehicle.body.setSpec(spec));
  const offStatus = events.on(connectionStatusChanged, ({ status }) => {
    if (status === 'offline' || status === 'failed') setRiding(false);
  });
  if (p.online) events.emit(localVehicleOffered, { vehicle: predicted });

  const offRender = render.onBeforeRender((frameSeconds, alpha) => {
    // Presses while riding are dropped, not kept for later
    if (input.consumePress('camera') && !riding && !blocked) camera.nextMode();
    if (riding) return;
    if (attached && localPose) vehicle.place(localPose);
    else vehicle.sync(alpha);
    const telemetry = vehicle.telemetry();
    camera.update(frameSeconds, vehicle.object, telemetry.speedKmh);
    render.setFocus(vehicle.object.position);
    events.emit(vehicleTelemetry, telemetry);
    events.emit(playerLocated, telemetry);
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
      const reset = input.consumePress('reset') && !blocked;
      if (riding) return;
      const controls: VehicleControls = blocked
        ? PARKED
        : {
            steer: input.steer(),
            throttle: Number(input.held('forward')),
            brake: Number(input.held('back')),
            handbrake: input.held('handbrake'),
          };
      if (attached) {
        // Networking steps the vehicle with this input, in time with the server
        events.emit(moveIntentChanged, { ...commandFromControls(controls), reset });
        return;
      }
      if (reset) vehicle.reset(false);
      stepVehicles(world, [{ body: vehicle.body, controls }], stepSeconds, cfg, (substep) =>
        vehicle.afterSubstep(substep),
      );
      vehicle.afterStep(controls, stepSeconds);
    },
    moveVehicle(pose) {
      if (attached || riding) return false;
      vehicle.moveTo(pose);
      return true;
    },
    dispose() {
      if (p.online) events.emit(localVehicleOffered, { vehicle: undefined });
      offPlayers();
      offTuned();
      offBlocked();
      offStatus();
      remotes?.dispose();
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
