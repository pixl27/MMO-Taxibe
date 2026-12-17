// Organism: the people at the stops (offline run), as stand-in people in one instanced mesh (one
// draw call), facing the road. Shows who waits at each stop, and for a few seconds the people
// who just got off there.
import { Quaternion, Vector3, type Scene } from 'three';
import type { CityStop, Passenger, PassengersConfig } from '@taxibe/shared';
import { personLook } from '../atoms/person-look.ts';
import { queueSpot } from '../atoms/queue.ts';
import { createPeopleMesh } from '../molecules/people-mesh.ts';

export interface Crowd {
  /** Who waits, with the stop index of each person. */
  setWaiting(people: readonly { readonly passenger: Passenger; readonly stop: number }[]): void;
  /** Someone got off at a stop: they stand there for `lingerSeconds`. */
  addAlighted(passenger: Passenger, stop: number): void;
  update(frameSeconds: number): void;
  dispose(): void;
}

interface Placed {
  readonly passenger: Passenger;
  readonly stop: number;
  age: number;
}

const UP = new Vector3(0, 1, 0);

export function createCrowd(
  stops: readonly CityStop[],
  cfg: Pick<PassengersConfig, 'visuals' | 'people'>,
  groundY: number,
  maxPeople: number,
  scene: Scene,
): Crowd {
  const v = cfg.visuals;
  const figures = createPeopleMesh(scene, cfg.people, 'standing', 'Crowd', maxPeople);
  const position = new Vector3();
  const facing = new Quaternion();

  let waiting: Placed[] = [];
  let alighted: Placed[] = [];

  const layout = (): void => {
    let index = 0;
    const place = (people: readonly Placed[], side: 'waiting' | 'alighted'): void => {
      const perStop = new Map<number, number>();
      for (const { passenger, stop } of people) {
        if (index >= maxPeople) return;
        const spot = perStop.get(stop) ?? 0;
        perStop.set(stop, spot + 1);
        const s = stops[stop]!;
        const [x, z] = queueSpot(s.sign, s.yaw, spot, v.personSpacing, side);
        // Facing the road: from the sign towards the stop on the road
        const yaw = Math.atan2(s.position[0] - s.sign[0], s.position[1] - s.sign[1]);
        figures.set(
          index,
          position.set(x, groundY, z),
          facing.setFromAxisAngle(UP, yaw),
          personLook(passenger.id, cfg.people),
        );
        index++;
      }
    };
    place(waiting, 'waiting');
    place(alighted, 'alighted');
    figures.show(index);
  };

  return {
    setWaiting(people) {
      waiting = people.map((p) => ({ ...p, age: 0 }));
      layout();
    },
    addAlighted(passenger, stop) {
      alighted.push({ passenger, stop, age: 0 });
      layout();
    },
    update(frameSeconds) {
      if (alighted.length === 0) return;
      for (const p of alighted) p.age += frameSeconds;
      const kept = alighted.filter((p) => p.age < v.lingerSeconds);
      if (kept.length === alighted.length) return;
      alighted = kept;
      layout();
    },
    dispose: () => figures.dispose(),
  };
}
