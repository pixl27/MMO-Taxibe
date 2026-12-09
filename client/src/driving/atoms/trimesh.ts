// Atom: a Three.js mesh as triangle arrays in world space, for a Rapier trimesh collider.
import { Vector3, type Mesh } from 'three';

export interface TriangleData {
  readonly vertices: Float32Array;
  readonly indices: Uint32Array;
}

export function meshToTriangles(mesh: Mesh): TriangleData {
  mesh.updateWorldMatrix(true, false);
  const position = mesh.geometry.getAttribute('position');
  const vertices = new Float32Array(position.count * 3);
  const v = new Vector3();
  for (let i = 0; i < position.count; i++) {
    // fromBufferAttribute un-quantizes meshopt-compressed positions
    v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
    vertices.set([v.x, v.y, v.z], i * 3);
  }
  const index = mesh.geometry.getIndex();
  const indices = index
    ? Uint32Array.from(index.array)
    : Uint32Array.from({ length: position.count }, (_, i) => i);
  return { vertices, indices };
}
