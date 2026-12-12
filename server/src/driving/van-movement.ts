// World movement with real vehicles: one Rapier world per room with the generated test city's
// colliders and one van per player, run by the same shared physics the client predicts with.
// The server is the authority (rule 16): clients only send pedals and steering.
import {
  vehiclePlaced,
  vehicleTuned,
  type CityLayout,
  type DrivingConfig,
  type EventBus,
  type MoveCommand,
  type PlayerState,
  type ServerDrivingConfig,
  type VehicleSpec,
} from '@taxibe/shared';
import {
  addCityColliders,
  behind,
  controlsFromCommand,
  createPhysicsWorld,
  createSelfReset,
  createVehicleBody,
  spawnPose,
  stepVehicles,
  writeStateFields,
  yawOf,
  type DrivenVehicle,
  type Pose,
  type SelfReset,
  type VehicleBody,
  type VehicleControls,
} from '@taxibe/shared/physics';
import type { WorldMovement, WorldMovementFactory } from '../networking/index.ts';

export interface VanMovementOptions {
  readonly drive: DrivingConfig;
  readonly server: ServerDrivingConfig;
  readonly spec: VehicleSpec;
  readonly layout: CityLayout;
  /** Follows vehicleTuned: parts fitted to a player's van (M10). */
  readonly events: EventBus;
  /** Thickness of the ground collider. Unit: meters. */
  readonly groundThickness: number;
}

interface Van extends DrivenVehicle {
  controls: VehicleControls;
  readonly selfReset: SelfReset;
}

const IDLE: MoveCommand = { throttle: 0, steer: 0, handbrake: false, reset: false };

/** Spawn offset of a slot along the street: 0, then alternately ahead and behind. */
export function slotOffset(slot: number, slots: number, spacing: number): number {
  const k = slot % slots;
  if (k === 0) return 0;
  return (k % 2 === 1 ? 1 : -1) * Math.ceil(k / 2) * spacing;
}

export function vanMovement(o: VanMovementOptions): WorldMovementFactory {
  const { drive, server, spec, layout } = o;
  const { yaw } = layout.spawn;
  const spawn = spawnPose(layout.spawn.position, yaw);

  return {
    id: 'vans',
    create({ roomId }): WorldMovement {
      const world = createPhysicsWorld(drive.physics);
      const colliders = addCityColliders(world, layout, o.groundThickness);
      const vans = new Map<string, Van>();
      const driven: Van[] = [];

      const write = (player: PlayerState, body: VehicleBody): void => {
        const snapshot = body.snapshot();
        writeStateFields(player, snapshot);
        player.heading = yawOf(snapshot.quaternion);
      };

      const offTuned = o.events.on(vehicleTuned, (tuned) => {
        if (tuned.roomId === roomId) vans.get(tuned.sessionId)?.body.setSpec(tuned.spec);
      });

      const offPlaced = o.events.on(vehiclePlaced, (placed) => {
        const van = placed.roomId === roomId ? vans.get(placed.sessionId) : undefined;
        if (!van) return;
        const arrival = spawnPose(placed.position, placed.yaw);
        const free = (pose: Pose): boolean =>
          driven.every((other) => {
            const at = other.body.chassis.translation();
            const gap = Math.hypot(at.x - pose.position.x, at.z - pose.position.z);
            return other === van || gap >= server.spawnSpacingMeters;
          });
        // Someone already stands there: a place further ahead
        let pose = arrival;
        for (let slot = 1; slot < server.spawnSlots && !free(pose); slot++) {
          pose = behind(arrival, placed.yaw, -slot * server.spawnSpacingMeters);
        }
        van.body.place(pose);
        van.selfReset.clear();
      });

      return {
        join(sessionId, player, slot) {
          // A player without a vehicle of their own (e.g. a receveur) rides in someone else's
          if (!player.hasVehicle) return;
          const distance = slotOffset(slot, server.spawnSlots, server.spawnSpacingMeters);
          const body = createVehicleBody(world, spec, behind(spawn, yaw, distance), drive);
          const van: Van = {
            body,
            controls: controlsFromCommand(IDLE),
            selfReset: createSelfReset(drive),
          };
          vans.set(sessionId, van);
          driven.push(van);
          write(player, body);
        },
        step(dtSeconds, players, commands) {
          for (const [sessionId, van] of vans) {
            // No input this step (lag): keep the last pedals
            const command = commands.get(sessionId);
            if (!command) continue;
            if (command.reset) {
              van.body.reset(false);
              van.selfReset.clear();
            }
            van.controls = controlsFromCommand(command);
          }
          stepVehicles(world, driven, dtSeconds, drive);
          for (const [sessionId, van] of vans) {
            van.selfReset.check(van.body, dtSeconds);
            const player = players.get(sessionId);
            if (player) write(player, van.body);
          }
        },
        leave(sessionId) {
          const van = vans.get(sessionId);
          if (!van) return;
          vans.delete(sessionId);
          driven.splice(driven.indexOf(van), 1);
          van.body.dispose();
        },
        dispose() {
          offTuned();
          offPlaced();
          for (const van of vans.values()) van.body.dispose();
          vans.clear();
          driven.length = 0;
          colliders.dispose();
          world.free();
        },
      };
    },
  };
}
