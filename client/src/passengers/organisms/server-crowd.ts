// Organism: the passengers the server has waiting on the city route (online play), as one
// instanced mesh of capsules like the offline crowd. Those at a stop queue at its sign; those
// flagging a bus down elsewhere stand on the sidewalk next to their spot on the route.
//   passengersRendered (waiting) → update()
import {
  CapsuleGeometry,
  Color,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  type Scene,
} from 'three';
import { createRng, type CityRoute, type PassengersConfig } from '@taxibe/shared';
import { queueSpot } from '../atoms/queue.ts';
import { createSidewalk } from '../atoms/sidewalk.ts';
import type { WaitingPassengerView } from '../events.ts';

export interface ServerCrowd {
  /** Call with the waiting passengers each frame (empty when offline). */
  update(waiting: readonly WaitingPassengerView[]): void;
  dispose(): void;
}

const CAPSULE_SEGMENTS = { cap: 3, radial: 6 };

export function createServerCrowd(
  route: CityRoute,
  cfg: PassengersConfig,
  groundY: number,
  scene: Scene,
): ServerCrowd {
  const v = cfg.visuals;
  const max = cfg.npcs.maxWaitingPerVariant;
  const sidewalk = createSidewalk(route);
  const geometry = new CapsuleGeometry(
    v.personRadius,
    v.personHeight - 2 * v.personRadius,
    CAPSULE_SEGMENTS.cap,
    CAPSULE_SEGMENTS.radial,
  );
  const material = new MeshLambertMaterial();
  const mesh = new InstancedMesh(geometry, material, max);
  const matrix = new Matrix4();
  const color = new Color();
  // Create the color buffer up front, so the material is built with per-person colors
  for (let i = 0; i < max; i++) mesh.setColorAt(i, color);
  mesh.count = 0;
  scene.add(mesh);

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
        if (stop >= 0) {
          const place = queued.get(stop) ?? 0;
          queued.set(stop, place + 1);
          const s = route.stops[stop]!;
          spot = queueSpot(s.sign, s.yaw, place, v.personSpacing, 'waiting');
        } else {
          spot = sidewalk.spot(p.x, p.z);
        }
        matrix.makeTranslation(spot[0], groundY + v.personHeight / 2, spot[1]);
        mesh.setMatrixAt(index, matrix);
        mesh.setColorAt(index, color.set(createRng(p.id).pick(v.personColors)));
        index++;
      }
      mesh.count = index;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      // The bounds are cached for frustum culling; people changed, so measure them again
      mesh.computeBoundingSphere();
    },
    dispose() {
      scene.remove(mesh);
      geometry.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
}
