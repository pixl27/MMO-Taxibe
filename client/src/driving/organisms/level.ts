// Organism: a drivable level. Shows the model and makes every mesh solid (exact triangle
// colliders: terrain, roads). Meshes named with an off-road prefix count as dirt.
import { Mesh, type Object3D, type Scene } from 'three';
import { placeModel } from '../atoms/model.ts';
import { RAPIER } from '@taxibe/shared/physics';
import { meshToTriangles } from '../atoms/trimesh.ts';
import type { GLTF } from '../../render/index.ts';

export interface Level {
  readonly object: Object3D;
  /** True if this collider is off-road ground. */
  isOffroad(collider: RAPIER.Collider | null): boolean;
  dispose(): void;
}

export function createLevel(
  gltf: GLTF,
  scene: Scene,
  world: RAPIER.World,
  offroadPrefixes: readonly string[],
): Level {
  const object = placeModel(gltf, { cast: false, receive: true });
  object.name = 'Level';
  scene.add(object);
  object.updateMatrixWorld(true);

  const offroad = new Set<number>();
  const colliders: RAPIER.Collider[] = [];
  object.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    const { vertices, indices } = meshToTriangles(node);
    const collider = world.createCollider(RAPIER.ColliderDesc.trimesh(vertices, indices));
    colliders.push(collider);
    // glTF primitives become child meshes: check the mesh and its named parent
    const names = [node.name, node.parent?.name ?? ''];
    if (names.some((name) => offroadPrefixes.some((prefix) => name.startsWith(prefix)))) {
      offroad.add(collider.handle);
    }
  });

  return {
    object,
    isOffroad: (collider) => collider !== null && offroad.has(collider.handle),
    dispose() {
      for (const collider of colliders) world.removeCollider(collider, false);
      scene.remove(object);
    },
  };
}
