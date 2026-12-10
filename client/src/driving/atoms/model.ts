// Atom: a copy of a loaded model, ready to add to the scene with shadow settings.
import { Mesh, type Object3D } from 'three';
import type { GLTF } from '../../render/index.ts';

export function placeModel(gltf: GLTF, shadows: { cast: boolean; receive: boolean }): Object3D {
  const model = gltf.scene.clone(true);
  model.traverse((node) => {
    if (node instanceof Mesh) {
      node.castShadow = shadows.cast;
      node.receiveShadow = shadows.receive;
    }
  });
  return model;
}
