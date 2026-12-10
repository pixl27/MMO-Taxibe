// Organism: the people at the stops, as one instanced mesh of capsules (one draw call). Shows
// who waits at each stop, and for a few seconds the people who just got off there.
import {
  CapsuleGeometry,
  Color,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  type Scene,
} from 'three';
import { createRng, type CityStop, type Passenger, type PassengersConfig } from '@taxibe/shared';
import { queueSpot } from '../atoms/queue.ts';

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

const CAPSULE_SEGMENTS = { cap: 3, radial: 6 };

export function createCrowd(
  stops: readonly CityStop[],
  v: PassengersConfig['visuals'],
  groundY: number,
  maxPeople: number,
  scene: Scene,
): Crowd {
  const geometry = new CapsuleGeometry(
    v.personRadius,
    v.personHeight - 2 * v.personRadius,
    CAPSULE_SEGMENTS.cap,
    CAPSULE_SEGMENTS.radial,
  );
  const material = new MeshLambertMaterial();
  const mesh = new InstancedMesh(geometry, material, maxPeople);
  const matrix = new Matrix4();
  const color = new Color();
  // Create the color buffer up front, so the material is built with per-person colors
  for (let i = 0; i < maxPeople; i++) mesh.setColorAt(i, color);
  mesh.count = 0;
  scene.add(mesh);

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
        matrix.makeTranslation(x, groundY + v.personHeight / 2, z);
        mesh.setMatrixAt(index, matrix);
        mesh.setColorAt(index, color.set(createRng(passenger.id).pick(v.personColors)));
        index++;
      }
    };
    place(waiting, 'waiting');
    place(alighted, 'alighted');
    mesh.count = index;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    // The bounds are cached for frustum culling; people moved, so measure them again
    mesh.computeBoundingSphere();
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
    dispose() {
      scene.remove(mesh);
      geometry.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
}
