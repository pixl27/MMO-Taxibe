// Organism: the riders of every bus in the room, drawn where they sit or stand, for every player,
// in the bus's stand-in cabin (seats and floor from its interior data: bus-cabins.ts).
// Reads the synced passengers and buses from the room state and the bus poses from networking each
// frame, places riders from each bus's interior data (molecules/rider-places.ts) and draws them
// (bus-riders.ts). The drawing is shared through atoms/drawn-riders.ts for the receveur's aim.
//   roomJoined / connectionStatusChanged / playersRendered → in
import {
  BUSES_STATE_FIELD,
  connectionStatusChanged,
  PASSENGERS_STATE_FIELD,
  playersRendered,
  roomJoined,
  type EventBus,
  type PassengersConfig,
  type PoseFields,
} from '@taxibe/shared';
import type { Scene } from 'three';
import { setDrawnRiders } from '../atoms/drawn-riders.ts';
import { vehicleGround, vehicleInterior } from '../atoms/interiors.ts';
import { placeRiders, type RiderPlace, type RiderPlaceSources } from '../molecules/rider-places.ts';
import { createBusCabins, type CabinBus } from './bus-cabins.ts';
import { createBusRiders } from './bus-riders.ts';

/** The parts of the room state this reads (synced by Colyseus). */
interface RidersRoomState {
  readonly [PASSENGERS_STATE_FIELD]?: RiderPlaceSources['passengers'];
  readonly [BUSES_STATE_FIELD]?: { get(busId: string): { readonly vehicleId: string } | undefined };
}

export interface SyncedRiders {
  /** Call once per rendered frame, before the frame is drawn. */
  frame(): void;
  dispose(): void;
}

export function createSyncedRiders(
  scene: Scene,
  events: EventBus,
  cfg: Pick<PassengersConfig, 'people' | 'riders' | 'cabin'>,
): SyncedRiders {
  const drawing = createBusRiders(scene, cfg);
  const cabins = createBusCabins(scene, cfg.cabin, vehicleInterior, vehicleGround);
  const cabinBuses: (CabinBus & { vehicleId: string; pose: PoseFields })[] = [];
  setDrawnRiders(drawing);
  let state: RidersRoomState | undefined;
  // Rendered poses by session id (a bus's pose is its driver's), copied each frame
  const poses = new Map<string, PoseFields & { seen: boolean }>();
  const places: RiderPlace[] = [];
  const noPassengers = { forEach() {} } satisfies RiderPlaceSources['passengers'];
  const sources: RiderPlaceSources = {
    get passengers() {
      return state?.[PASSENGERS_STATE_FIELD] ?? noPassengers;
    },
    vehicleOf: (busId) => state?.[BUSES_STATE_FIELD]?.get(busId)?.vehicleId,
    poseOf: (busId) => poses.get(busId),
    interiorOf: vehicleInterior,
    groundOf: vehicleGround,
  };

  const offs = [
    events.on(roomJoined, (room) => {
      state = room.state as RidersRoomState;
    }),
    events.on(connectionStatusChanged, ({ status }) => {
      if (status !== 'offline' && status !== 'failed') return;
      state = undefined;
      poses.clear();
    }),
    events.on(playersRendered, ({ players }) => {
      for (const pose of poses.values()) pose.seen = false;
      for (const player of players) {
        let pose = poses.get(player.sessionId);
        if (!pose)
          poses.set(
            player.sessionId,
            (pose = { x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, seen: true }),
          );
        pose.x = player.x;
        pose.y = player.y;
        pose.z = player.z;
        pose.qx = player.qx;
        pose.qy = player.qy;
        pose.qz = player.qz;
        pose.qw = player.qw;
        pose.seen = true;
      }
      for (const [id, pose] of poses) if (!pose.seen) poses.delete(id);
    }),
  ];

  return {
    frame() {
      drawing.update(places, state ? placeRiders(sources, places) : 0);
      // Every drawn bus whose vehicle is known (a player without a bus has none)
      let count = 0;
      if (state)
        for (const [busId, pose] of poses) {
          const vehicleId = sources.vehicleOf(busId);
          if (vehicleId === undefined) continue;
          const bus = (cabinBuses[count++] ??= { vehicleId, pose });
          bus.vehicleId = vehicleId;
          bus.pose = pose;
        }
      cabinBuses.length = count;
      cabins.update(cabinBuses);
    },
    dispose() {
      for (const off of offs) off();
      setDrawnRiders(undefined);
      drawing.dispose();
      cabins.dispose();
    },
  };
}
