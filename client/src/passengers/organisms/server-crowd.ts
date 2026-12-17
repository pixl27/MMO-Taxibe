// Organism: the passengers the server has waiting on the city route (online play), as one
// instanced mesh of stand-in people like the offline crowd. Those at a stop queue at its sign,
// facing the road; those flagging a bus down elsewhere stand on the sidewalk next to their spot on
// the route, facing it.
//   passengersRendered (waiting) → update()
import { Quaternion, Vector3, type Scene } from 'three';
import type { CityRoute, PassengersConfig } from '@taxibe/shared';
import { personLook } from '../atoms/person-look.ts';
import { queueSpot } from '../atoms/queue.ts';
import { createSidewalk } from '../atoms/sidewalk.ts';
import type { WaitingPassengerView } from '../events.ts';
import { createPeopleMesh } from '../molecules/people-mesh.ts';

export interface ServerCrowd {
  /** Call with the waiting passengers each frame (empty when offline). */
  update(waiting: readonly WaitingPassengerView[]): void;
  dispose(): void;
}

const UP = new Vector3(0, 1, 0);

export function createServerCrowd(
  route: CityRoute,
  cfg: PassengersConfig,
  groundY: number,
  scene: Scene,
): ServerCrowd {
  const v = cfg.visuals;
  const max = cfg.npcs.maxWaitingPerVariant;
  const sidewalk = createSidewalk(route);
  const people = createPeopleMesh(scene, cfg.people, 'standing', 'Crowd', max);
  const position = new Vector3();
  const facing = new Quaternion();

  const queued = new Map<number, number>();
  // Only lay out again when who waits changes (they stand still while waiting)
  let shown = '';

  return {
    update(waiting) {
      const key = waiting.map((p) => p.id).join();
      if (key === shown) return;
      shown = key;
      queued.clear();
      let index = 0;
      for (const p of waiting) {
        if (index >= max) break;
        const stop = sidewalk.stopAt(p.x, p.z, cfg.npcs.boardRadiusMeters);
        let spot;
        let yaw;
        if (stop >= 0) {
          const place = queued.get(stop) ?? 0;
          queued.set(stop, place + 1);
          const s = route.stops[stop]!;
          spot = queueSpot(s.sign, s.yaw, place, v.personSpacing, 'waiting');
          yaw = Math.atan2(s.position[0] - s.sign[0], s.position[1] - s.sign[1]);
        } else {
          spot = sidewalk.spot(p.x, p.z);
          yaw = Math.atan2(p.x - spot[0], p.z - spot[1]);
        }
        people.set(
          index,
          position.set(spot[0], groundY, spot[1]),
          facing.setFromAxisAngle(UP, yaw),
          personLook(p.id, cfg.people),
        );
        index++;
      }
      people.show(index);
    },
    dispose: () => people.dispose(),
  };
}
