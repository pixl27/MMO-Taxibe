// Atom: glTF binary (.glb) support for Core's asset loader. Models are meshopt-compressed with
// WebP textures by the asset pipeline (tools/assets).
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { AssetParser } from '../../core/index.ts';

export type { GLTF };

export function createGltfParser(): AssetParser {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  return async (response) => loader.parseAsync(await response.arrayBuffer(), '');
}
