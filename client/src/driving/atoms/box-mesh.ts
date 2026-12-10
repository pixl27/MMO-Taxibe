// Atom: many coloured boxes as one mesh (one draw call), roofs shaded darker than walls.
import { BoxGeometry, Color, Float32BufferAttribute, Mesh, MeshLambertMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { CityBox } from '@taxibe/shared';

/** Up-facing normals (roofs) have y = 1; walls and bottoms are 0 or -1. */
const ROOF_NORMAL_Y = 1;

export function boxMesh(boxes: readonly CityBox[], roofShade: number): Mesh {
  const color = new Color();
  const parts = boxes.map((box) => {
    const geometry = new BoxGeometry(box.width, box.height, box.depth);
    geometry.translate(box.x, box.y + box.height / 2, box.z);
    const normals = geometry.getAttribute('normal');
    const colors = new Float32Array(normals.count * 3);
    for (let i = 0; i < normals.count; i++) {
      color.set(box.color);
      if (normals.getY(i) === ROOF_NORMAL_Y) color.multiplyScalar(roofShade);
      color.toArray(colors, i * 3);
    }
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    return geometry;
  });
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return new Mesh(merged, new MeshLambertMaterial({ vertexColors: true }));
}
