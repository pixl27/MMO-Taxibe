// The receveur in the world room (M30, design notes 1.20): one synced entry per bus that has a
// receveur (`receveurs`, by bus id), starting at the interior's receveurStart in first person.
// Their client sends where they stand and look (`receveur.pose`) and the camera they use
// (`receveur.view`). The server never trusts the pose: it must come from the bus's receveur, it
// is kept on the walkable floor, and it can't move faster than walking (plus lag slack).
// `receveur.collectFare` collects a rider's fare by hand when the rule allows it (collectRefusal:
// first person, a rider of their bus, unpaid, within reach plus lag slack; rate-limited); the
// fare then goes through Passengers (passengerFarePaid) like any collection. A refusal is sent
// back with its reason.
// `receveur.door` steps out of the bus through the nearest door, or back in (doorRefusal: first
// person, near a door, the bus stopped, or slow enough to catch it when stepping in); outside,
// the pose is in the world. A receveur outside while the bus drives, or beyond the leash, for
// leftBehindSeconds is put back aboard (design notes 1.20).
import { MapSchema, t } from '@colyseus/schema';
import {
  BUSES_STATE_FIELD,
  busSpeed,
  clampToFloor,
  doorDistanceOutside,
  doorRefusal,
  leftBehind,
  nearestDoor,
  stepInPlace,
  stepOutPlace,
  worldToBody,
  collectRefusal,
  crewMemberJoined,
  crewMemberLeft,
  parseCollectFare,
  parseReceveurPose,
  parseReceveurView,
  RECEVEUR_MESSAGES,
  RECEVEUR_ROLE,
  RECEVEURS_STATE_FIELD,
  ReceveurState,
  fareCollected,
  PASSENGERS_STATE_FIELD,
  PHASE_CODES,
  passengerFarePaid,
  riderReach,
  type CollectRefusal,
  type PassengerState,
  type BusState,
  type DoorRefusal,
  type EventBus,
  type PlayerState,
  type ReceveurConfig,
  type VehicleInterior,
} from '@taxibe/shared';
import type { WorldFeature } from '../networking/index.ts';

export interface ReceveurFeatureDependencies {
  readonly config: ReceveurConfig;
  /** Interiors by vehicle id (shared/data/vehicle-interiors/). */
  readonly interiors: ReadonlyMap<string, VehicleInterior>;
  readonly events: EventBus;
}

export function createReceveurFeature(deps: ReceveurFeatureDependencies): WorldFeature {
  const { config, interiors, events } = deps;
  return {
    id: 'receveur',
    stateFields: { [RECEVEURS_STATE_FIELD]: t.map(ReceveurState) },
    create(room) {
      const receveurs = room.state[RECEVEURS_STATE_FIELD] as MapSchema<ReceveurState>;
      const buses = room.state[BUSES_STATE_FIELD] as MapSchema<BusState> | undefined;
      const passengers = room.state[PASSENGERS_STATE_FIELD] as
        MapSchema<PassengerState> | undefined;
      const players = room.state.players as MapSchema<PlayerState>;
      /** How long each receveur outside has been left behind (seconds). */
      const behind = new Map<string, number>();
      /** Collections in the current second, per receveur (rate limit). */
      const collects = new Map<string, { since: number; count: number }>();
      /** Bus id of each receveur, and when their last pose arrived (room clock, seconds). */
      const busOf = new Map<string, string>();
      const lastPoseAt = new Map<string, number>();
      let clock = 0;

      const interiorOf = (busId: string): VehicleInterior | undefined => {
        const vehicleId = buses?.get(busId)?.vehicleId;
        return vehicleId === undefined ? undefined : interiors.get(vehicleId);
      };

      const offs = [
        events.on(crewMemberJoined, (member) => {
          if (member.roomId !== room.roomId || member.role !== RECEVEUR_ROLE) return;
          const interior = interiorOf(member.busId);
          const entry = new ReceveurState();
          entry.sessionId = member.sessionId;
          entry.firstPerson = true;
          if (interior) {
            entry.x = interior.receveurStart.position[0];
            entry.z = interior.receveurStart.position[1];
            entry.yaw = interior.receveurStart.yaw;
          }
          receveurs.set(member.busId, entry);
          busOf.set(member.sessionId, member.busId);
          lastPoseAt.set(member.sessionId, clock);
        }),
        events.on(crewMemberLeft, (member) => {
          if (member.roomId !== room.roomId || member.role !== RECEVEUR_ROLE) return;
          if (receveurs.get(member.busId)?.sessionId === member.sessionId) {
            receveurs.delete(member.busId);
          }
          busOf.delete(member.sessionId);
          lastPoseAt.delete(member.sessionId);
          behind.delete(member.sessionId);
          collects.delete(member.sessionId);
        }),
      ];

      const entryOf = (sessionId: string): { busId: string; entry: ReceveurState } | undefined => {
        const busId = busOf.get(sessionId);
        const entry = busId === undefined ? undefined : receveurs.get(busId);
        return busId !== undefined && entry?.sessionId === sessionId ? { busId, entry } : undefined;
      };

      /** Puts a receveur back aboard through the door nearest to them. */
      const stepIn = (sessionId: string, entry: ReceveurState, bus: PlayerState): void => {
        const interior = interiorOf(busOf.get(sessionId) ?? '');
        if (!interior) return;
        const [bx, bz] = worldToBody(bus, entry.x, entry.z);
        const nearest = nearestDoor(interior, bx, bz);
        const place = nearest
          ? stepInPlace(interior, nearest.door)
          : {
              x: interior.receveurStart.position[0],
              z: interior.receveurStart.position[1],
              yaw: interior.receveurStart.yaw,
            };
        entry.outside = false;
        entry.x = place.x;
        entry.z = place.z;
        entry.yaw = place.yaw;
        behind.delete(sessionId);
        lastPoseAt.set(sessionId, clock);
      };

      return {
        messages: {
          [RECEVEUR_MESSAGES.pose]: (sessionId, payload) => {
            const pose = parseReceveurPose(payload);
            const mine = entryOf(sessionId);
            // A pose in the other frame was sent before the client saw a step out or in
            if (!pose || !mine || pose.outside !== mine.entry.outside) return;
            const interior = interiorOf(mine.busId);
            if (!interior) return;
            // No faster than walking since the last pose (plus slack for uneven message timing)
            const elapsed = clock - (lastPoseAt.get(sessionId) ?? clock);
            lastPoseAt.set(sessionId, clock);
            const reach = config.walkSpeedMetersPerSecond * elapsed + config.reachSlackMeters;
            let dx = pose.x - mine.entry.x;
            let dz = pose.z - mine.entry.z;
            const moved = Math.hypot(dx, dz);
            if (moved > reach) {
              dx *= reach / moved;
              dz *= reach / moved;
            }
            // Aboard, on the floor; outside, anywhere on the ground (shortcut: no walls or
            // buildings yet, the left-behind timer keeps them near the bus)
            const [x, z] = mine.entry.outside
              ? [mine.entry.x + dx, mine.entry.z + dz]
              : clampToFloor(interior, mine.entry.x + dx, mine.entry.z + dz);
            mine.entry.x = x;
            mine.entry.z = z;
            mine.entry.yaw = pose.yaw;
          },
          [RECEVEUR_MESSAGES.collectFare]: (sessionId, payload) => {
            const request = parseCollectFare(payload);
            const mine = entryOf(sessionId);
            const interior = mine && interiorOf(mine.busId);
            if (!request || !mine || !interior) return;
            const refuse = (reason: CollectRefusal): void =>
              room.send(sessionId, RECEVEUR_MESSAGES.collectRefused, {
                passengerId: request.passengerId,
                reason,
              });
            let window = collects.get(sessionId);
            if (!window || clock - window.since >= 1) {
              collects.set(sessionId, (window = { since: clock, count: 0 }));
            }
            if (++window.count > config.maxCollectsPerSecond) return refuse('tooFast');
            const rider = passengers?.get(request.passengerId);
            const onBoard = rider?.phase === PHASE_CODES.riding && rider.busId === mine.busId;
            const refusal = collectRefusal(
              {
                outside: mine.entry.outside,
                firstPerson: mine.entry.firstPerson,
                sameBus: onBoard,
                alreadyPaid: rider?.paid ?? false,
                distance: rider
                  ? riderReach(interior, rider.place, mine.entry.x, mine.entry.z)
                  : Infinity,
              },
              config,
              config.reachSlackMeters,
            );
            if (refusal) return refuse(refusal);
            events.emit(passengerFarePaid, {
              roomId: room.roomId,
              passengerId: request.passengerId,
            });
            events.emit(fareCollected, {
              roomId: room.roomId,
              busId: mine.busId,
              passengerId: request.passengerId,
              sessionId,
            });
          },
          [RECEVEUR_MESSAGES.door]: (sessionId) => {
            const mine = entryOf(sessionId);
            const interior = mine && interiorOf(mine.busId);
            const bus = mine && players.get(mine.busId);
            if (!mine || !interior || !bus) return;
            const { entry } = mine;
            const nearest = entry.outside ? undefined : nearestDoor(interior, entry.x, entry.z);
            const refusal: DoorRefusal | undefined = doorRefusal(
              {
                firstPerson: entry.firstPerson,
                outside: entry.outside,
                busSpeed: busSpeed(bus),
                doorDistance: entry.outside
                  ? doorDistanceOutside(interior, bus, entry.x, entry.z)
                  : (nearest?.distance ?? Infinity),
              },
              config.door,
              config.reachSlackMeters,
            );
            if (refusal) {
              room.send(sessionId, RECEVEUR_MESSAGES.doorRefused, { reason: refusal });
              return;
            }
            if (entry.outside) return stepIn(sessionId, entry, bus);
            const place = stepOutPlace(bus, nearest!.door, config.door);
            entry.outside = true;
            entry.x = place.x;
            entry.z = place.z;
            entry.yaw = place.yaw;
            behind.set(sessionId, 0);
            lastPoseAt.set(sessionId, clock);
          },
          [RECEVEUR_MESSAGES.view]: (sessionId, payload) => {
            const view = parseReceveurView(payload);
            const mine = entryOf(sessionId);
            if (view && mine) mine.entry.firstPerson = view.firstPerson;
          },
        },
        step(dtSeconds) {
          clock += dtSeconds;
          // Receveurs outside: back aboard once left behind long enough
          for (const [sessionId, seconds] of behind) {
            const mine = entryOf(sessionId);
            const interior = mine && interiorOf(mine.busId);
            const bus = mine && players.get(mine.busId);
            if (!mine || !interior || !bus || !mine.entry.outside) {
              behind.delete(sessionId);
              continue;
            }
            const distance = doorDistanceOutside(interior, bus, mine.entry.x, mine.entry.z);
            const now = leftBehind(busSpeed(bus), distance, config.door) ? seconds + dtSeconds : 0;
            if (now >= config.door.leftBehindSeconds) stepIn(sessionId, mine.entry, bus);
            else behind.set(sessionId, now);
          }
        },
        dispose() {
          for (const off of offs) off();
        },
      };
    },
  };
}
