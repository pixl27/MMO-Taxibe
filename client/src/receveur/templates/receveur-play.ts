// Template: playing as a receveur (design notes 1.20). While the local player holds the receveur
// seat of a bus (localCrewChanged), this places the camera: first person at eye height where they
// stand, walking on the bus's floor, or the chase camera outside the bus (camera key). It sends
// where they stand (`receveur.pose`, a few times a second while it changes) and the view switch
// (`receveur.view`). Every receveur in the room is drawn standing in their bus, except the local
// one in first person.
import { Object3D, type PerspectiveCamera } from 'three';
import {
  connectionStatusChanged,
  localCrewChanged,
  messageToServer,
  playersRendered,
  RECEVEUR_MESSAGES,
  RECEVEUR_ROLE,
  roomJoined,
  type DrivingConfig,
  type EventBus,
  type PoseFields,
  type ReceveurConfig,
  type VehicleInterior,
} from '@taxibe/shared';
import { createChaseCamera } from '../../driving/index.ts';
import type { RenderWorld } from '../../render/index.ts';
import { vehicleGround, vehicleInterior } from '../atoms/interiors.ts';
import { attachFirstPersonLook } from '../molecules/look-input.ts';
import { attachWalkControls } from '../molecules/walk-input.ts';
import { look, walk, type WalkPose } from '../molecules/walk.ts';
import { createFirstPersonCamera } from '../organisms/first-person-camera.ts';
import { createReceveurFigures, type FigurePlace } from '../organisms/receveur-figures.ts';

const KMH_PER_MPS = 3.6;

export interface ReceveurPlayParts {
  readonly render: RenderWorld;
  readonly events: EventBus;
  readonly receveur: ReceveurConfig;
  readonly driving: DrivingConfig;
}

/** The parts of the room state this reads. */
interface ReceveurRoomState {
  readonly buses?: { get(busId: string): { readonly vehicleId: string } | undefined };
  readonly receveurs?: {
    get(
      busId: string,
    ): { readonly sessionId: string; x: number; z: number; yaw: number } | undefined;
    forEach(
      callback: (
        entry: {
          readonly sessionId: string;
          readonly x: number;
          readonly z: number;
          readonly yaw: number;
        },
        busId: string,
      ) => void,
    ): void;
  };
}

interface Seat {
  readonly busId: string;
  readonly interior: VehicleInterior;
  /** Floor height in the bus's body frame. */
  readonly floorY: number;
  /** Placed from the server's start point once it arrives. */
  started: boolean;
}

export function createReceveurPlay(p: ReceveurPlayParts): { dispose(): void } {
  const { render, events, receveur } = p;
  const camera = render.camera as PerspectiveCamera;
  const controls = attachWalkControls(events, p.driving.keyboard);
  const me: WalkPose = { x: 0, z: 0, yaw: 0, pitch: 0 };
  const detachLook = attachFirstPersonLook(render.canvas, p.driving.camera, (dYaw, dPitch) => {
    if (seat && firstPerson) look(me, dYaw, dPitch, receveur.pitchLimitRadians);
  });
  const firstPersonCamera = createFirstPersonCamera(camera);
  const chase = createChaseCamera(camera, p.driving.camera, [0, 0, 0], () => null);
  const busObject = new Object3D();
  const figures = createReceveurFigures(render.scene, receveur.figure);

  let room: { sessionId: string; state: ReceveurRoomState } | undefined;
  let seat: Seat | undefined;
  let firstPerson = true;
  // Rendered poses by session id (a bus's pose is its driver's), copied each frame
  const poses = new Map<string, PoseFields>();
  const places: FigurePlace[] = [];
  const lastBus = { x: 0, z: 0 };
  const sent = { x: Number.NaN, z: 0, yaw: 0, pitch: 0 };
  let sinceSent = 0;

  const sendView = (): void =>
    events.emit(messageToServer, { type: RECEVEUR_MESSAGES.view, payload: { firstPerson } });

  const offs = [
    events.on(roomJoined, ({ sessionId, state }) => {
      room = { sessionId, state: state as ReceveurRoomState };
    }),
    events.on(connectionStatusChanged, ({ status }) => {
      if (status !== 'offline' && status !== 'failed') return;
      room = undefined;
      seat = undefined;
      figures.update([]);
    }),
    events.on(localCrewChanged, (place) => {
      seat = undefined;
      if (!place || place.role !== RECEVEUR_ROLE || !room) return;
      const vehicleId = room.state.buses?.get(place.busId)?.vehicleId ?? '';
      const interior = vehicleInterior(vehicleId);
      if (!interior) return;
      seat = {
        busId: place.busId,
        interior,
        floorY: vehicleGround(vehicleId) + interior.floorY,
        started: false,
      };
      firstPerson = true;
      sent.x = Number.NaN;
    }),
    events.on(playersRendered, ({ players }) => {
      for (const player of players) {
        let pose = poses.get(player.sessionId);
        if (!pose)
          poses.set(player.sessionId, (pose = { x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1 }));
        pose.x = player.x;
        pose.y = player.y;
        pose.z = player.z;
        pose.qx = player.qx;
        pose.qy = player.qy;
        pose.qz = player.qz;
        pose.qw = player.qw;
      }
      if (poses.size > players.length) {
        for (const id of poses.keys())
          if (!players.some((pl) => pl.sessionId === id)) poses.delete(id);
      }
    }),
  ];

  const drawFigures = (): void => {
    let count = 0;
    room?.state.receveurs?.forEach((entry, busId) => {
      const bus = poses.get(busId);
      const vehicleId = room?.state.buses?.get(busId)?.vehicleId ?? '';
      const interior = vehicleInterior(vehicleId);
      if (!bus || !interior) return;
      const local = entry.sessionId === room?.sessionId;
      if (local && firstPerson) return;
      // The local receveur is drawn where they are now, the others where the server has them
      const place = (places[count] ??= {} as FigurePlace) as {
        -readonly [K in keyof FigurePlace]: FigurePlace[K];
      };
      place.bus = bus;
      place.x = local ? me.x : entry.x;
      place.z = local ? me.z : entry.z;
      place.yaw = local ? me.yaw : entry.yaw;
      place.floorY = vehicleGround(vehicleId) + interior.floorY;
      count++;
    });
    places.length = count;
    figures.update(places);
  };

  const sendPose = (frameSeconds: number): void => {
    sinceSent += frameSeconds;
    if (sinceSent < 1 / receveur.poseSendsPerSecond) return;
    if (sent.x === me.x && sent.z === me.z && sent.yaw === me.yaw && sent.pitch === me.pitch)
      return;
    sinceSent = 0;
    sent.x = me.x;
    sent.z = me.z;
    sent.yaw = me.yaw;
    sent.pitch = me.pitch;
    events.emit(messageToServer, {
      type: RECEVEUR_MESSAGES.pose,
      payload: { x: me.x, z: me.z, yaw: me.yaw, pitch: me.pitch },
    });
  };

  const offRender = render.onBeforeRender((frameSeconds) => {
    const cameraPressed = controls.consumeCameraPress();
    const bus = seat && poses.get(seat.busId);
    if (seat && bus) {
      if (!seat.started) {
        // Start where the server put us (the interior's receveur start)
        const entry = room?.state.receveurs?.get(seat.busId);
        if (entry?.sessionId !== room?.sessionId || !entry) return;
        me.x = entry.x;
        me.z = entry.z;
        me.yaw = entry.yaw;
        me.pitch = 0;
        seat.started = true;
      }
      if (cameraPressed) {
        firstPerson = !firstPerson;
        sendView();
      }
      if (firstPerson) {
        walk(me, controls.input(), frameSeconds, receveur.walkSpeedMetersPerSecond, seat.interior);
        firstPersonCamera.place(bus, me, seat.floorY + receveur.eyeHeight);
      } else {
        busObject.position.set(bus.x, bus.y, bus.z);
        busObject.quaternion.set(bus.qx, bus.qy, bus.qz, bus.qw);
        const speed =
          Math.hypot(bus.x - lastBus.x, bus.z - lastBus.z) / Math.max(frameSeconds, 1e-3);
        chase.update(frameSeconds, busObject, speed * KMH_PER_MPS);
      }
      lastBus.x = bus.x;
      lastBus.z = bus.z;
      render.setFocus(busObject.position.set(bus.x, bus.y, bus.z));
      sendPose(frameSeconds);
    }
    drawFigures();
  });

  return {
    dispose() {
      offRender();
      for (const off of offs) off();
      figures.dispose();
      detachLook();
      controls.dispose();
    },
  };
}
