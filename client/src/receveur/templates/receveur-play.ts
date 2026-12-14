// Template: playing as a receveur (design notes 1.20). While the local player holds the receveur
// seat of a bus (localCrewChanged), this places the camera: first person at eye height where they
// stand, walking on the bus's floor, or the chase camera outside the bus (camera key). It sends
// where they stand (`receveur.pose`, a few times a second while it changes) and the view switch
// (`receveur.view`). Every receveur in the room is drawn standing in their bus, except the local
// one in first person. Outside, the mouse (or a finger) turns the camera around the bus and the
// wheel zooms, like the driver's. In first person the riders of their bus are drawn on their places; the
// one under the aim (centre of the view while the mouse is captured, else the cursor) is outlined (white: collectable, red: not), and a click (PC) or a tap
// (phone) collects their fare (`receveur.collectFare`, checked again by the server).
import { Object3D, Raycaster, Vector2, type PerspectiveCamera } from 'three';
import {
  collectRefusal,
  connectionStatusChanged,
  fareCollectRefused,
  messageFromServer,
  PHASE_CODES,
  placeSpot,
  riderReach,
  type CollectRefusal,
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
import { attachLook, createChaseCamera } from '../../driving/index.ts';
import type { RenderWorld } from '../../render/index.ts';
import { createCrosshair } from '../atoms/crosshair.ts';
import { vehicleGround, vehicleInterior } from '../atoms/interiors.ts';
import { attachCollectPointer } from '../molecules/collect-input.ts';
import { attachFirstPersonLook } from '../molecules/look-input.ts';
import { attachWalkControls } from '../molecules/walk-input.ts';
import { look, walk, type WalkPose } from '../molecules/walk.ts';
import { createFirstPersonCamera } from '../organisms/first-person-camera.ts';
import { createReceveurFigures, type FigurePlace } from '../organisms/receveur-figures.ts';
import { createRiders, type RiderPlace } from '../organisms/riders.ts';

const KMH_PER_MPS = 3.6;

export interface ReceveurPlayParts {
  readonly render: RenderWorld;
  readonly events: EventBus;
  readonly receveur: ReceveurConfig;
  readonly driving: DrivingConfig;
}

/** The parts of the room state this reads. */
interface ReceveurRoomState {
  readonly passengers?: {
    forEach(
      callback: (
        rider: {
          readonly phase: number;
          readonly busId: string;
          readonly place: number;
          readonly paid: boolean;
        },
        passengerId: string,
      ) => void,
    ): void;
  };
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
  const outside = (): boolean => seat !== undefined && !firstPerson;
  const detachOrbit = attachLook(render.canvas, p.driving.camera, {
    look: (dYaw, dPitch) => {
      if (outside()) chase.look(dYaw, dPitch);
    },
    zoom: (direction) => {
      if (outside()) chase.zoom(direction);
    },
    recenter: () => {
      if (outside()) chase.recenter();
    },
  });
  const busObject = new Object3D();
  const figures = createReceveurFigures(render.scene, receveur.figure);
  const riders = createRiders(render.scene, receveur.riders, receveur.outline);
  const crosshair = createCrosshair(render.canvas, receveur.crosshair);
  const riderPlaces: { -readonly [K in keyof RiderPlace]: RiderPlace[K] }[] = [];
  let riderCount = 0;
  const ray = new Raycaster();
  const pointer = new Vector2();
  /** A refused rider shows a red outline for a moment. */
  const flash = { passengerId: '', seconds: 0 };
  const collector = attachCollectPointer(render.canvas, receveur.tap, (ndcX, ndcY) => {
    const index = pickRider(ndcX, ndcY);
    const rider = riderPlaces[index];
    if (!rider || index >= riderCount) return;
    if (refusalFor(rider)) {
      flashRefused(rider.passengerId);
      return;
    }
    // The server checks reach from where it has us: tell it first
    sinceSent = Number.POSITIVE_INFINITY;
    sendPose(0);
    events.emit(messageToServer, {
      type: RECEVEUR_MESSAGES.collectFare,
      payload: { passengerId: rider.passengerId },
    });
  });

  let room: { sessionId: string; state: ReceveurRoomState } | undefined;
  let seat: Seat | undefined;
  let firstPerson = true;
  // Rendered poses by session id (a bus's pose is its driver's), copied each frame
  const poses = new Map<string, PoseFields>();
  const places: FigurePlace[] = [];
  const lastBus = { x: 0, z: 0 };
  const sent = { x: Number.NaN, z: 0, yaw: 0, pitch: 0 };
  let sinceSent = 0;

  const flashRefused = (passengerId: string): void => {
    flash.passengerId = passengerId;
    flash.seconds = receveur.outline.refusedFlashSeconds;
  };

  /** Why this rider can't be collected now (the same rule the server applies, without slack). */
  const refusalFor = (rider: RiderPlace): CollectRefusal | undefined =>
    seat
      ? collectRefusal(
          {
            firstPerson,
            sameBus: true,
            alreadyPaid: rider.paid,
            distance: riderReach(
              seat.interior,
              riderPlaceOf.get(rider.passengerId) ?? -1,
              me.x,
              me.z,
            ),
          },
          receveur,
        )
      : 'otherBus';
  const riderPlaceOf = new Map<string, number>();

  const pickRider = (ndcX: number, ndcY: number): number => {
    ray.setFromCamera(pointer.set(ndcX, ndcY), camera);
    return riders.pick(ray);
  };

  /** Fills riderPlaces with this bus's riders on their places. */
  const placeRiders = (bus: PoseFields, current: Seat): void => {
    riderCount = 0;
    riderPlaceOf.clear();
    const ground = current.floorY - current.interior.floorY;
    room?.state.passengers?.forEach((rider, passengerId) => {
      if (rider.phase !== PHASE_CODES.riding || rider.busId !== current.busId) return;
      const spot = placeSpot(current.interior, rider.place);
      if (!spot) return;
      const place = (riderPlaces[riderCount] ??= {} as (typeof riderPlaces)[number]);
      place.passengerId = passengerId;
      place.bus = bus;
      place.x = spot.position[0];
      place.y = ground + spot.position[1];
      place.z = spot.position[2];
      place.yaw = spot.yaw;
      place.seated = spot.kind === 'seat';
      place.paid = rider.paid;
      riderPlaceOf.set(passengerId, rider.place);
      riderCount++;
    });
  };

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
      riders.update(riderPlaces, 0);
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
    events.on(messageFromServer, ({ type, payload }) => {
      if (type !== RECEVEUR_MESSAGES.collectRefused) return;
      const refused = payload as { passengerId?: unknown; reason?: unknown };
      if (typeof refused.passengerId !== 'string' || typeof refused.reason !== 'string') return;
      flashRefused(refused.passengerId);
      events.emit(fareCollectRefused, {
        passengerId: refused.passengerId,
        reason: refused.reason as CollectRefusal,
      });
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
    if (!bus || !firstPerson) riders.update(riderPlaces, 0);
    crosshair.show(Boolean(bus) && firstPerson && collector.captured());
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
        if (firstPerson) chase.release();
        sendView();
      }
      if (firstPerson) {
        walk(me, controls.input(), frameSeconds, receveur.walkSpeedMetersPerSecond, seat.interior);
        firstPersonCamera.place(bus, me, seat.floorY + receveur.eyeHeight);
        placeRiders(bus, seat);
        riders.update(riderPlaces, riderCount);
        flash.seconds = Math.max(0, flash.seconds - frameSeconds);
        // PC: outline the rider under the aim (the centre while captured, else the cursor)
        const flashed =
          flash.seconds > 0
            ? riderPlaces.findIndex((r, i) => i < riderCount && r.passengerId === flash.passengerId)
            : -1;
        const aim = collector.aim();
        const aimed = aim ? pickRider(aim.x, aim.y) : -1;
        const shown = flashed >= 0 ? flashed : aimed;
        const target = riderPlaces[shown];
        riders.outline(
          shown,
          flashed >= 0 || (target && refusalFor(target))
            ? receveur.outline.refusedColor
            : receveur.outline.collectableColor,
        );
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
      riders.dispose();
      crosshair.dispose();
      collector.dispose();
      detachLook();
      detachOrbit();
      controls.dispose();
    },
  };
}
