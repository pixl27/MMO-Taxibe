// The receveur in the world room (M30, design notes 1.20): one synced entry per bus that has a
// receveur (`receveurs`, by bus id), starting at the interior's receveurStart in first person.
// Their client sends where they stand and look (`receveur.pose`) and the camera they use
// (`receveur.view`). The server never trusts the pose: it must come from the bus's receveur, it
// is kept on the walkable floor, and it can't move faster than walking (plus lag slack).
import { MapSchema, t } from '@colyseus/schema';
import {
  BUSES_STATE_FIELD,
  clampToFloor,
  crewMemberJoined,
  crewMemberLeft,
  parseReceveurPose,
  parseReceveurView,
  RECEVEUR_MESSAGES,
  RECEVEUR_ROLE,
  RECEVEURS_STATE_FIELD,
  ReceveurState,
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
