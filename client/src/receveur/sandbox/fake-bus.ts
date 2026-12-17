// Sandbox stand-in for the server and crews: one bus with riders on its places, the local player
// as its receveur, and the receveur's messages answered with the same shared rules the server
// uses (position kept on the floor, collectRefusal with the server's slack, stepping out and
// back in with doorRefusal, put back aboard when left behind). Pure: no three.js,
// no DOM, so it is tested on its own. The page feeds its state and players to the real modules.
import {
  busSpeed,
  clampToFloor,
  collectRefusal,
  doorDistanceOutside,
  doorRefusal,
  leftBehind,
  nearestDoor,
  stepInPlace,
  stepOutPlace,
  worldToBody,
  interiorCapacity,
  parseCollectFare,
  parseReceveurPose,
  parseReceveurView,
  PHASE_CODES,
  RECEVEUR_MESSAGES,
  riderReach,
  type PlayerView,
  type ReceveurConfig,
  type VehicleInterior,
} from '@taxibe/shared';

export interface FakeRider {
  phase: number;
  busId: string;
  place: number;
  paid: boolean;
}

export interface FakeReceveur {
  sessionId: string;
  /** Stepped out: x, z, yaw are in the world. */
  outside: boolean;
  x: number;
  z: number;
  yaw: number;
  firstPerson: boolean;
}

export interface FakeBusOptions {
  readonly busId: string;
  readonly vehicleId: string;
  /** The local player's session id (the receveur). */
  readonly sessionId: string;
  readonly interior: VehicleInterior;
  readonly receveur: ReceveurConfig;
  /** Height of the bus's body frame above the ground (minus the ground under the body). */
  readonly bodyY: number;
}

/** A message the fake server sends back (like `messageFromServer`). */
export interface FakeReply {
  readonly type: string;
  readonly payload: unknown;
}

export interface FakeBus {
  /** Room state as the client modules read it (synced maps by their state field names). */
  readonly state: {
    readonly passengers: Map<string, FakeRider>;
    readonly buses: Map<string, { readonly vehicleId: string }>;
    readonly receveurs: Map<string, FakeReceveur>;
    /** The bus's synced pose and velocity (its driver's player), by bus id. */
    readonly players: Map<string, FakeBusPose>;
  };
  /** The bus driver and the receveur, as networking would render them this frame. */
  players(): readonly PlayerView[];
  /** Moves the bus: on a circle of `radius` meters at `speed` m/s (0: parked). */
  step(seconds: number, speed: number, radius: number): void;
  /** Handles one of the receveur's messages; returns the server's answer, if any. */
  receive(type: string, payload: unknown): FakeReply | undefined;
  /** Boards up to `count` riders on the free places (seats first). Returns how many boarded. */
  board(count: number): number;
  /** Everyone gets off. */
  empty(): void;
  /** Every rider owes their fare again. */
  unpay(): void;
}

export interface FakeBusPose {
  x: number;
  z: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
  vx: number;
  vz: number;
}

export function createFakeBus(o: FakeBusOptions): FakeBus {
  const start = o.interior.receveurStart;
  const state = {
    passengers: new Map<string, FakeRider>(),
    buses: new Map([[o.busId, { vehicleId: o.vehicleId }]]),
    receveurs: new Map<string, FakeReceveur>([
      [
        o.busId,
        {
          sessionId: o.sessionId,
          x: start.position[0],
          z: start.position[1],
          yaw: start.yaw,
          firstPerson: true,
          outside: false,
        },
      ],
    ]),
    players: new Map<string, FakeBusPose>(),
  };
  /** How long the receveur outside has been left behind (seconds). */
  let behind = 0;
  const capacity = interiorCapacity(o.interior);
  let nextId = 1;
  /** Angle along the circle the bus drives (radians). */
  let angle = 0;
  const bus = {
    sessionId: o.busId,
    name: 'Bus',
    x: 0,
    y: o.bodyY,
    z: 0,
    heading: 0,
    qx: 0,
    qy: 0,
    qz: 0,
    qw: 1,
    vx: 0,
    vz: 0,
    connected: true,
    local: false,
    hasVehicle: true,
    ridesWith: '',
  };
  const me = { ...bus, sessionId: o.sessionId, name: 'Receveur', local: true };
  Object.assign(me, { hasVehicle: false, ridesWith: o.busId });
  const players = [bus, me] as PlayerView[];
  state.players.set(o.busId, bus);
  const entry = () => state.receveurs.get(o.busId)!;
  const stepIn = (): void => {
    const [bx, bz] = worldToBody(bus, entry().x, entry().z);
    const nearest = nearestDoor(o.interior, bx, bz);
    if (!nearest) return;
    Object.assign(entry(), { outside: false, ...stepInPlace(o.interior, nearest.door) });
    behind = 0;
  };

  return {
    state,
    players() {
      Object.assign(me, { x: bus.x, y: bus.y, z: bus.z, qy: bus.qy, qw: bus.qw });
      return players;
    },
    step(seconds, speed, radius) {
      const moving = speed > 0 && radius > 0;
      if (entry().outside) {
        const distance = doorDistanceOutside(o.interior, bus, entry().x, entry().z);
        behind = leftBehind(moving ? speed : 0, distance, o.receveur.door) ? behind + seconds : 0;
        if (behind >= o.receveur.door.leftBehindSeconds) stepIn();
      }
      if (!moving) {
        bus.vx = 0;
        bus.vz = 0;
        return;
      }
      // Counterclockwise seen from above: the bus turns left, its yaw is the tangent
      angle += (speed * seconds) / radius;
      bus.x = radius * Math.sin(angle);
      bus.z = radius * Math.cos(angle) - radius;
      const yaw = angle + Math.PI / 2;
      bus.heading = yaw;
      bus.qy = Math.sin(yaw / 2);
      bus.qw = Math.cos(yaw / 2);
      bus.vx = speed * Math.cos(angle);
      bus.vz = -speed * Math.sin(angle);
    },
    receive(type, payload) {
      if (type === RECEVEUR_MESSAGES.pose) {
        const pose = parseReceveurPose(payload);
        if (!pose || pose.outside !== entry().outside) return undefined;
        const [x, z] = pose.outside ? [pose.x, pose.z] : clampToFloor(o.interior, pose.x, pose.z);
        Object.assign(entry(), { x, z, yaw: pose.yaw });
      } else if (type === RECEVEUR_MESSAGES.door) {
        const me = entry();
        const nearest = me.outside ? undefined : nearestDoor(o.interior, me.x, me.z);
        const reason = doorRefusal(
          {
            firstPerson: me.firstPerson,
            outside: me.outside,
            busSpeed: busSpeed(bus),
            doorDistance: me.outside
              ? doorDistanceOutside(o.interior, bus, me.x, me.z)
              : (nearest?.distance ?? Infinity),
          },
          o.receveur.door,
          o.receveur.reachSlackMeters,
        );
        if (reason) return { type: RECEVEUR_MESSAGES.doorRefused, payload: { reason } };
        if (me.outside) stepIn();
        else {
          Object.assign(me, {
            outside: true,
            ...stepOutPlace(bus, nearest!.door, o.receveur.door),
          });
          behind = 0;
        }
      } else if (type === RECEVEUR_MESSAGES.view) {
        const view = parseReceveurView(payload);
        if (view) entry().firstPerson = view.firstPerson;
      } else if (type === RECEVEUR_MESSAGES.collectFare) {
        const collect = parseCollectFare(payload);
        if (!collect) return undefined;
        const rider = state.passengers.get(collect.passengerId);
        const reason = collectRefusal(
          {
            outside: entry().outside,
            firstPerson: entry().firstPerson,
            sameBus: rider?.busId === o.busId && rider.phase === PHASE_CODES.riding,
            alreadyPaid: rider?.paid ?? false,
            distance: rider ? riderReach(o.interior, rider.place, entry().x, entry().z) : Infinity,
          },
          o.receveur,
          o.receveur.reachSlackMeters,
        );
        if (reason)
          return {
            type: RECEVEUR_MESSAGES.collectRefused,
            payload: { passengerId: collect.passengerId, reason },
          };
        rider!.paid = true;
      }
      return undefined;
    },
    board(count) {
      const taken = new Set([...state.passengers.values()].map((rider) => rider.place));
      let boarded = 0;
      for (let place = 0; place < capacity && boarded < count; place++) {
        if (taken.has(place)) continue;
        state.passengers.set(`rider-${nextId++}`, {
          phase: PHASE_CODES.riding,
          busId: o.busId,
          place,
          paid: false,
        });
        boarded++;
      }
      return boarded;
    },
    empty() {
      state.passengers.clear();
    },
    unpay() {
      for (const rider of state.passengers.values()) rider.paid = false;
    },
  };
}
