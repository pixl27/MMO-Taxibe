// Organism: the riders of every bus, drawn on their places (seated or standing) for every player,
// flat-coloured (unlit) by paid / unpaid, with an optional outline around one of them (the
// receveur's aim). Stand-in capsules until characters exist: one instanced mesh for all buses (one
// draw call) plus the outline, a slightly larger copy drawn inside out (cheap enough for low-end
// phones). Picking uses the instanced mesh with a three.js ray.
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
  type Scene,
} from 'three';
import type { PassengersConfig } from '@taxibe/shared';
import { busPointToWorld, busRotation } from '../atoms/bus-frame.ts';
import type { RiderDrawing } from '../atoms/drawn-riders.ts';
import type { RiderPlace } from '../molecules/rider-places.ts';

const UP = new Vector3(0, 1, 0);
const CAPSULE_SEGMENTS = 4;
const CAPSULE_RADIAL_SEGMENTS = 8;
/** Instances made up front; the mesh is rebuilt twice as big when more riders show. */
const FIRST_CAPACITY = 32;

export interface BusRiders extends RiderDrawing {
  /** Draws the first `count` places this frame (0 hides them all). */
  update(places: readonly RiderPlace[], count: number): void;
  dispose(): void;
}

export function createBusRiders(scene: Scene, cfg: PassengersConfig['riders']): BusRiders {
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
  const grow = new Matrix4();
  const widen = new Matrix4();
  const growBy = (t: number) =>
    grow
      .makeTranslation(0, -t, 0)
      .multiply(
        widen.makeScale((radius + t) / radius, (height + 2 * t) / height, (radius + t) / radius),
      );
  // Who is drawn at each instance, from the last update
  const shown: { passengerId: string; busId: string }[] = [];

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
    update(places, count) {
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
        const who = (shown[i] ??= { passengerId: '', busId: '' });
        who.passengerId = place.passengerId;
        who.busId = place.busId;
      }
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      boundsStale = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      if (count === 0) outline.visible = false;
    },
    pick(ray, busId) {
      if (mesh.count === 0) return undefined;
      if (boundsStale) {
        mesh.computeBoundingSphere();
        boundsStale = false;
      }
      hits.length = 0;
      mesh.raycast(ray, hits as never);
      let best: string | undefined;
      let bestDistance = Infinity;
      for (const hit of hits) {
        const who = hit.instanceId === undefined ? undefined : shown[hit.instanceId];
        if (who && who.busId === busId && hit.distance < bestDistance) {
          best = who.passengerId;
          bestDistance = hit.distance;
        }
      }
      return best;
    },
    outline(passengerId, color, thicknessMeters) {
      let index = -1;
      if (passengerId !== undefined)
        for (let i = 0; i < mesh.count; i++)
          if (shown[i]!.passengerId === passengerId) {
            index = i;
            break;
          }
      outline.visible = index >= 0;
      if (!outline.visible) return;
      mesh.getMatrixAt(index, outline.matrix);
      outline.matrix.multiply(growBy(thicknessMeters));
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
