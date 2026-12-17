// Template: playing as a receveur (design notes 1.20). While the local player holds the receveur
// seat of a bus (localCrewChanged), this places the camera: first person at eye height where they
// stand, walking on the bus's floor, or the chase camera outside the bus (camera key). It sends
// where they stand (`receveur.pose`, a few times a second while it changes) and the view switch
// (`receveur.view`). Every receveur in the room is drawn standing in their bus, except the local
// one in first person. Outside, the mouse (or a finger) turns the camera around the bus and the
// wheel zooms, like the driver's. Riders are drawn in every bus by the passengers module; in first
// person the rider of their bus under the aim (centre of the view while the mouse is captured,
// else the cursor) is outlined (white: collectable, red: not), and a click (PC) or a tap (phone)
// collects their fare (`receveur.collectFare`, checked again by the server).
// At a stop, the door key or button steps out through the nearest door (`receveur.door`, checked
// by the server): outside, they walk on the ground in the world, the button steps back in, and a
// note warns when the bus leaves without them (they are put back aboard after a while).
import { Object3D, Quaternion, Raycaster, Vector2, Vector3, type PerspectiveCamera } from 'three';
import {
  busSpeed,
  collectRefusal,
  doorDistanceOutside,
  doorRefusal,
  leftBehind,
  nearestDoor,
  type BusPose,
  type DoorRefusal,
  type Translator,
  connectionStatusChanged,
  fareCollectRefused,
  messageFromServer,
  PHASE_CODES,
  riderReach,
  type CollectRefusal,
  localCrewChanged,
  messageToServer,
  playersRendered,
  RECEVEUR_MESSAGES,
  RECEVEUR_ROLE,
  roomJoined,
  type DrivingConfig,
  type PassengersConfig,
  type EventBus,
  type PoseFields,
  type ReceveurConfig,
  type VehicleInterior,
} from '@taxibe/shared';
import { attachLook, createChaseCamera } from '../../driving/index.ts';
import {
  busPointToWorld,
  markUnpaidRiders,
  outlineRider,
  pickRider,
  vehicleGround,
  vehicleInterior,
} from '../../passengers/index.ts';
import type { RenderWorld } from '../../render/index.ts';
import { createCrosshair } from '../atoms/crosshair.ts';
import { createDoorButton } from '../atoms/door-button.ts';
import { attachDoorKey, keyLabel } from '../molecules/door-input.ts';
import { attachCollectPointer } from '../molecules/collect-input.ts';
import { attachFirstPersonLook } from '../molecules/look-input.ts';
import { attachWalkControls } from '../molecules/walk-input.ts';
import { look, walk, type WalkPose } from '../molecules/walk.ts';
import { createFirstPersonCamera } from '../organisms/first-person-camera.ts';
import { createReceveurFigures, type FigurePlace } from '../organisms/receveur-figures.ts';

const KMH_PER_MPS = 3.6;
const HIDDEN_DOOR = { label: undefined, enabled: false, note: '' } as const;
/** The world as a "bus" at the origin: places outside the bus use the bus-frame helpers. */
const WORLD: PoseFields = { x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1 };

export interface ReceveurPlayParts {
  readonly render: RenderWorld;
  readonly events: EventBus;
  readonly receveur: ReceveurConfig;
  readonly driving: DrivingConfig;
  readonly i18n: Translator;
  /** The passengers' stand-in people (receveurs are drawn as them). */
  readonly people: PassengersConfig['people'];
}

/** The parts of the room state this reads. */
interface ReceveurEntry {
  readonly sessionId: string;
  readonly outside: boolean;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

interface ReceveurRoomState {
  readonly players?: { get(sessionId: string): BusPose | undefined };
  readonly passengers?: {
    get(passengerId: string):
      | {
          readonly phase: number;
          readonly busId: string;
          readonly place: number;
          readonly paid: boolean;
        }
      | undefined;
  };
  readonly buses?: { get(busId: string): { readonly vehicleId: string } | undefined };
  readonly receveurs?: {
    get(busId: string): ReceveurEntry | undefined;
    forEach(callback: (entry: ReceveurEntry, busId: string) => void): void;
  };
}

interface Seat {
  readonly busId: string;
  readonly interior: VehicleInterior;
  /** Floor height in the bus's body frame. */
  readonly floorY: number;
  /** Ground height under the bus, in its body frame. */
  readonly groundY: number;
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
  const figures = createReceveurFigures(render.scene, p.people, receveur.figure);
  const crosshair = createCrosshair(render.canvas, receveur.crosshair);
  const doorKeyLabel = keyLabel(receveur.door.key);
  const doorButton = createDoorButton(render.canvas, () => pressDoor());
  const detachDoorKey = attachDoorKey(receveur.door.key, () => pressDoor());
  /** Why the door can't be used now (client check, the server checks again). */
  let doorBlocked: DoorRefusal | undefined = 'farFromDoor';
  /** Outside: how long the bus has been leaving without us (the server's timer runs too). */
  let behindSeconds = 0;
  /** A refusal from the server shows under the button for a moment. */
  const doorFlash = { reason: undefined as DoorRefusal | undefined, seconds: 0 };
  const ray = new Raycaster();
  const pointer = new Vector2();
  /** A refused rider shows a red outline for a moment. */
  const flash = { passengerId: '', seconds: 0 };
  const collector = attachCollectPointer(render.canvas, receveur.tap, (ndcX, ndcY) => {
    if (outsideNow) return;
    const passengerId = riderAt(ndcX, ndcY);
    if (passengerId === undefined) return;
    if (refusalFor(passengerId)) {
      flashRefused(passengerId);
      return;
    }
    // The server checks reach from where it has us: tell it first
    sinceSent = Number.POSITIVE_INFINITY;
    sendPose(0);
    events.emit(messageToServer, {
      type: RECEVEUR_MESSAGES.collectFare,
      payload: { passengerId },
    });
  });

  let room: { sessionId: string; state: ReceveurRoomState } | undefined;
  let seat: Seat | undefined;
  let firstPerson = true;
  /** Stepped out of the bus (as the server has it): `me` is then in the world. */
  let outsideNow = false;
  // Rendered poses by session id (a bus's pose is its driver's), copied each frame
  const poses = new Map<string, PoseFields>();
  const places: FigurePlace[] = [];
  const lastBus = { x: 0, z: 0 };
  const sent = { x: Number.NaN, z: 0, yaw: 0, pitch: 0 };
  let sinceSent = 0;

  const pressDoor = (): void => {
    if (!seat || doorBlocked) return;
    // The server checks from where it has us: tell it first
    sinceSent = Number.POSITIVE_INFINITY;
    sendPose(0);
    events.emit(messageToServer, { type: RECEVEUR_MESSAGES.door, payload: {} });
  };

  const flashRefused = (passengerId: string): void => {
    flash.passengerId = passengerId;
    flash.seconds = receveur.outline.refusedFlashSeconds;
  };

  /** Why this rider can't be collected now (the same rule the server applies, without slack). */
  const refusalFor = (passengerId: string): CollectRefusal | undefined => {
    const rider = room?.state.passengers?.get(passengerId);
    if (!seat || !rider || rider.phase !== PHASE_CODES.riding || rider.busId !== seat.busId)
      return 'otherBus';
    return collectRefusal(
      {
        outside: outsideNow,
        firstPerson,
        sameBus: true,
        alreadyPaid: rider.paid,
        distance: riderReach(seat.interior, rider.place, me.x, me.z),
      },
      receveur,
    );
  };

  /** The rider of our bus at this point of the view (normalized device coordinates), if any. */
  const riderAt = (ndcX: number, ndcY: number): string | undefined => {
    if (!seat) return undefined;
    ray.setFromCamera(pointer.set(ndcX, ndcY), camera);
    return pickRider(ray, seat.busId);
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
      outlineRider(undefined, '', 0);
      markUnpaidRiders(undefined);
    }),
    events.on(localCrewChanged, (place) => {
      seat = undefined;
      markUnpaidRiders(undefined);
      if (!place || place.role !== RECEVEUR_ROLE || !room) return;
      const vehicleId = room.state.buses?.get(place.busId)?.vehicleId ?? '';
      const interior = vehicleInterior(vehicleId);
      if (!interior) return;
      seat = {
        busId: place.busId,
        interior,
        floorY: vehicleGround(vehicleId) + interior.floorY,
        groundY: vehicleGround(vehicleId),
        started: false,
      };
      firstPerson = true;
      outsideNow = false;
      behindSeconds = 0;
      // Who still owes their fare: a marker over them, for this receveur only
      markUnpaidRiders(place.busId);
      sent.x = Number.NaN;
    }),
    events.on(messageFromServer, ({ type, payload }) => {
      if (type === RECEVEUR_MESSAGES.doorRefused) {
        const reason = (payload as { reason?: unknown }).reason;
        if (reason === 'busMoving' || reason === 'farFromDoor') {
          doorFlash.reason = reason;
          doorFlash.seconds = receveur.outline.refusedFlashSeconds * 2;
        }
        return;
      }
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

  const groundPoint = new Vector3();
  const groundTurn = new Quaternion();
  /** World height of the ground under a bus (`groundY`: in its body frame). Flat ground. */
  const groundUnder = (bus: PoseFields, groundY: number): number =>
    busPointToWorld(bus, 0, groundY, 0, groundTurn, groundPoint).y;

  const drawFigures = (): void => {
    let count = 0;
    room?.state.receveurs?.forEach((entry, busId) => {
      const bus = poses.get(busId);
      const vehicleId = room?.state.buses?.get(busId)?.vehicleId ?? '';
      const interior = vehicleInterior(vehicleId);
      if (!bus || !interior) return;
      const local = entry.sessionId === room?.sessionId;
      if (local && firstPerson) return;
      // The local receveur is drawn where they are now, the others where the server has them;
      // outside the bus, in the world on the ground under it
      const outsideBus = local ? outsideNow : entry.outside;
      const place = (places[count] ??= {} as FigurePlace) as {
        -readonly [K in keyof FigurePlace]: FigurePlace[K];
      };
      place.sessionId = entry.sessionId;
      place.bus = outsideBus ? WORLD : bus;
      place.x = local ? me.x : entry.x;
      place.z = local ? me.z : entry.z;
      place.yaw = local ? me.yaw : entry.yaw;
      place.floorY = outsideBus
        ? groundUnder(bus, vehicleGround(vehicleId))
        : vehicleGround(vehicleId) + interior.floorY;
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
      payload: { outside: outsideNow, x: me.x, z: me.z, yaw: me.yaw, pitch: me.pitch },
    });
  };

  /** The door rule this frame, the left-behind warning, and the button. */
  const updateDoor = (frameSeconds: number): void => {
    const busPose = seat && room?.state.players?.get(seat.busId);
    if (!seat || !busPose) {
      doorBlocked = 'farFromDoor';
      doorButton.show(HIDDEN_DOOR);
      return;
    }
    const speed = busSpeed(busPose);
    const distance = outsideNow
      ? doorDistanceOutside(seat.interior, busPose, me.x, me.z)
      : (nearestDoor(seat.interior, me.x, me.z)?.distance ?? Infinity);
    doorBlocked = doorRefusal(
      { firstPerson, outside: outsideNow, busSpeed: speed, doorDistance: distance },
      receveur.door,
    );
    behindSeconds =
      outsideNow && leftBehind(speed, distance, receveur.door) ? behindSeconds + frameSeconds : 0;
    doorFlash.seconds = Math.max(0, doorFlash.seconds - frameSeconds);
    const flashed = doorFlash.seconds > 0 ? doorFlash.reason : undefined;
    const note =
      behindSeconds > 0
        ? p.i18n.t('receveur.door.leftBehind', {
            seconds: Math.max(0, Math.ceil(receveur.door.leftBehindSeconds - behindSeconds)),
          })
        : (flashed ?? doorBlocked) === 'busMoving'
          ? p.i18n.t('receveur.door.busMoving')
          : outsideNow && doorBlocked === 'farFromDoor'
            ? p.i18n.t('receveur.door.backToDoor')
            : '';
    // The door is used in first person; the left-behind warning shows in either view
    if (!firstPerson)
      return doorButton.show({ ...HIDDEN_DOOR, note: behindSeconds > 0 ? note : '' });
    doorButton.show({
      label:
        doorBlocked === 'farFromDoor'
          ? undefined
          : p.i18n.t(outsideNow ? 'receveur.door.in' : 'receveur.door.out', {
              key: doorKeyLabel,
            }),
      enabled: doorBlocked === undefined,
      note: doorBlocked === 'farFromDoor' && !outsideNow && behindSeconds === 0 ? '' : note,
    });
  };

  const offRender = render.onBeforeRender((frameSeconds) => {
    const cameraPressed = controls.consumeCameraPress();
    const bus = seat && poses.get(seat.busId);
    if (!bus || !firstPerson) outlineRider(undefined, '', 0);
    crosshair.show(Boolean(bus) && firstPerson && collector.captured());
    if (seat && bus) {
      const entry = room?.state.receveurs?.get(seat.busId);
      const mine = entry && entry.sessionId === room?.sessionId ? entry : undefined;
      if (!seat.started) {
        // Start where the server put us (the interior's receveur start)
        if (!mine) return;
        me.pitch = 0;
        seat.started = true;
        outsideNow = !mine.outside;
      }
      if (mine && mine.outside !== outsideNow) {
        // The server stepped us out or in (or put us back aboard): take its place
        outsideNow = mine.outside;
        me.x = mine.x;
        me.z = mine.z;
        me.yaw = mine.yaw;
        behindSeconds = 0;
        sent.x = Number.NaN;
      }
      if (cameraPressed) {
        firstPerson = !firstPerson;
        if (firstPerson) chase.release();
        sendView();
      }
      updateDoor(frameSeconds);
      if (firstPerson) {
        const area = outsideNow ? undefined : seat.interior;
        walk(me, controls.input(), frameSeconds, receveur.walkSpeedMetersPerSecond, area);
        if (outsideNow)
          firstPersonCamera.place(WORLD, me, groundUnder(bus, seat.groundY) + receveur.eyeHeight);
        else firstPersonCamera.place(bus, me, seat.floorY + receveur.eyeHeight);
        flash.seconds = Math.max(0, flash.seconds - frameSeconds);
        // PC: outline the rider under the aim (the centre while captured, else the cursor)
        const flashed = flash.seconds > 0 ? flash.passengerId : undefined;
        const aim = collector.aim();
        const shown = outsideNow
          ? undefined
          : (flashed ?? (aim ? riderAt(aim.x, aim.y) : undefined));
        outlineRider(
          shown,
          flashed !== undefined || (shown !== undefined && refusalFor(shown))
            ? receveur.outline.refusedColor
            : receveur.outline.collectableColor,
          receveur.outline.thicknessMeters,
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
      if (outsideNow && firstPerson)
        render.setFocus(busObject.position.set(me.x, groundUnder(bus, seat.groundY), me.z));
      else render.setFocus(busObject.position.set(bus.x, bus.y, bus.z));
      sendPose(frameSeconds);
    }
    if (!seat || !bus) doorButton.show(HIDDEN_DOOR);
    drawFigures();
  });

  return {
    dispose() {
      offRender();
      for (const off of offs) off();
      figures.dispose();
      outlineRider(undefined, '', 0);
      markUnpaidRiders(undefined);
      crosshair.dispose();
      doorButton.dispose();
      detachDoorKey();
      collector.dispose();
      detachLook();
      detachOrbit();
      controls.dispose();
    },
  };
}
