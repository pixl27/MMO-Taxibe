// Organism: the riders of the receveur's own bus, drawn on their places (seated or standing) in
// first person, flat-coloured (unlit) by paid / unpaid, with an outline around the one under the pointer.
// Stand-in capsules until characters exist: one instanced mesh (one draw call) plus the outline,
// a slightly larger copy drawn inside out (cheap enough for low-end phones). Picking uses the
// instanced mesh with a three.js ray.
import {
  BackSide,
  CapsuleGeometry,
  Color,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
  type Raycaster,
  type Scene,
} from 'three';
import type { PoseFields, ReceveurConfig } from '@taxibe/shared';
import { busPointToWorld, busRotation } from '../atoms/bus-frame.ts';

const UP = new Vector3(0, 1, 0);
const CAPSULE_SEGMENTS = 4;
const CAPSULE_RADIAL_SEGMENTS = 8;
const FIRST_CAPACITY = 18;

export interface RiderPlace {
  readonly passengerId: string;
  readonly bus: PoseFields;
  /** Seat or floor point in the bus's body frame (y: where the figure starts). */
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly seated: boolean;
  readonly paid: boolean;
}

export interface Riders {
  /** Draws the first `count` riders this frame (0 hides them all). */
  update(places: readonly RiderPlace[], count?: number): void;
  /** Index (in the last update) of the first rider the ray hits, or -1. */
  pick(ray: Raycaster): number;
  /** Outlines this rider (index in the last update) in this color, or none (-1). */
  outline(index: number, color: string): void;
  dispose(): void;
}

export function createRiders(
  scene: Scene,
  cfg: ReceveurConfig['riders'],
  outlineCfg: ReceveurConfig['outline'],
): Riders {
  const height = cfg.standingHeightMeters;
  const radius = cfg.radiusMeters;
  const geometry = new CapsuleGeometry(
    radius,
    Math.max(0, height - radius * 2),
    CAPSULE_SEGMENTS,
    CAPSULE_RADIAL_SEGMENTS,
  );
  // Feet at the origin
  geometry.translate(0, height / 2, 0);
  // Unlit: readable in a dark interior, and cheaper than lit shading
  const material = new MeshBasicMaterial();
  const unpaid = new Color(cfg.unpaidColor);
  const paid = new Color(cfg.paidColor);
  const seatedScale = cfg.seatedHeightMeters / height;

  const build = (capacity: number): InstancedMesh => {
    const built = new InstancedMesh(geometry, material, capacity);
    built.name = 'Riders';
    // Create the color buffer up front: the WebGPU renderer builds the material once, so a
    // buffer added after the first frame is never read (every rider would draw white)
    for (let i = 0; i < capacity; i++) built.setColorAt(i, unpaid);
    built.frustumCulled = false;
    built.count = 0;
    scene.add(built);
    return built;
  };
  let mesh = build(FIRST_CAPACITY);

  // Outline: the same capsule, a little bigger, only its inside faces drawn
  const outlineMaterial = new MeshBasicMaterial({ side: BackSide });
  const outline = new Mesh(geometry, outlineMaterial);
  outline.name = 'RiderOutline';
  outline.matrixAutoUpdate = false;
  outline.visible = false;
  scene.add(outline);
  const t = outlineCfg.thicknessMeters;
  const grow = new Matrix4()
    .makeTranslation(0, -t, 0)
    .multiply(
      new Matrix4().makeScale(
        (radius + t) / radius,
        (height + 2 * t) / height,
        (radius + t) / radius,
      ),
    );

  const matrix = new Matrix4();
  const position = new Vector3();
  const rotation = new Quaternion();
  const facing = new Quaternion();
  const scale = new Vector3();
  const hits: { instanceId?: number | undefined; distance: number }[] = [];
  // three.js works out an instanced mesh's pick bounds once; the riders move with their bus,
  // so they are worked out again (only when picking) after each update
  let boundsStale = true;

  return {
    update(places, count = places.length) {
      if (count > mesh.instanceMatrix.count) {
        scene.remove(mesh);
        mesh.dispose();
        mesh = build(count * 2);
      }
      for (let i = 0; i < count; i++) {
        const place = places[i]!;
        busPointToWorld(place.bus, place.x, place.y, place.z, rotation, position);
        busRotation(place.bus, rotation).multiply(facing.setFromAxisAngle(UP, place.yaw));
        scale.set(1, place.seated ? seatedScale : 1, 1);
        mesh.setMatrixAt(i, matrix.compose(position, rotation, scale));
        mesh.setColorAt(i, place.paid ? paid : unpaid);
      }
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      boundsStale = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      if (count === 0) outline.visible = false;
    },
    pick(ray) {
      if (mesh.count === 0) return -1;
      if (boundsStale) {
        mesh.computeBoundingSphere();
        boundsStale = false;
      }
      hits.length = 0;
      mesh.raycast(ray, hits as never);
      let best = -1;
      let bestDistance = Infinity;
      for (const hit of hits) {
        if (hit.instanceId !== undefined && hit.distance < bestDistance) {
          best = hit.instanceId;
          bestDistance = hit.distance;
        }
      }
      return best;
    },
    outline(index, color) {
      outline.visible = index >= 0 && index < mesh.count;
      if (!outline.visible) return;
      mesh.getMatrixAt(index, outline.matrix);
      outline.matrix.multiply(grow);
      outline.matrixWorldNeedsUpdate = true;
      outlineMaterial.color.set(color);
    },
    dispose() {
      scene.remove(mesh, outline);
      mesh.dispose();
      geometry.dispose();
      material.dispose();
      outlineMaterial.dispose();
    },
  };
}
