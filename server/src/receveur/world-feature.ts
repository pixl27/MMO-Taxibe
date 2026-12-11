// The receveur in the world room (M30, design notes 1.20): one synced entry per bus that has a
// receveur (`receveurs`, by bus id), starting at the interior's receveurStart in first person.
// Their client sends where they stand and look (`receveur.pose`) and the camera they use
// (`receveur.view`). The server never trusts the pose: it must come from the bus's receveur, it
// is kept on the walkable floor, and it can't move faster than walking (plus lag slack).
// `receveur.collectFare` collects a rider's fare by hand when the rule allows it (collectRefusal:
// first person, a rider of their bus, unpaid, within reach plus lag slack; rate-limited); the
// fare then goes through Passengers (passengerFarePaid) like any collection. A refusal is sent
// back with its reason.
import { MapSchema, t } from '@colyseus/schema';
import {
  BUSES_STATE_FIELD,
  clampToFloor,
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
  type EventBus,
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
          collects.delete(member.sessionId);
        }),
      ];

      const entryOf = (sessionId: string): { busId: string; entry: ReceveurState } | undefined => {
        const busId = busOf.get(sessionId);
        const entry = busId === undefined ? undefined : receveurs.get(busId);
        return busId !== undefined && entry?.sessionId === sessionId ? { busId, entry } : undefined;
      };

      return {
        messages: {
          [RECEVEUR_MESSAGES.pose]: (sessionId, payload) => {
            const pose = parseReceveurPose(payload);
            const mine = entryOf(sessionId);
            if (!pose || !mine) return;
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
            const [x, z] = clampToFloor(interior, mine.entry.x + dx, mine.entry.z + dz);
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
          [RECEVEUR_MESSAGES.view]: (sessionId, payload) => {
            const view = parseReceveurView(payload);
            const mine = entryOf(sessionId);
            if (view && mine) mine.entry.firstPerson = view.firstPerson;
          },
        },
        step(dtSeconds) {
          clock += dtSeconds;
        },
        dispose() {
          for (const off of offs) off();
        },
      };
    },
  };
}
