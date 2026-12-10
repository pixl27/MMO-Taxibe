// Atom: the ink outline of toon skins, an "inverted hull": the mesh drawn again, pushed out along
// its normals, back faces only (the same trick as the Solidify modifier of van-body.blend).
import { BackSide, Color } from 'three';
import { normalLocal, positionLocal, uniform } from 'three/tsl';
import { MeshBasicNodeMaterial } from 'three/webgpu';

/**
 * `width` in meters; `unitsPerMeter` converts it to the mesh's own units (quantized models carry
 * a scale on their node, so their local units are not meters).
 */
export function createOutlineMaterial(
  width: number,
  color: string,
  unitsPerMeter: number,
): MeshBasicNodeMaterial {
  const material = new MeshBasicNodeMaterial({ side: BackSide });
  material.positionNode = positionLocal.add(normalLocal.mul(uniform(width * unitsPerMeter)));
  material.colorNode = uniform(new Color(color));
  material.toneMapped = false;
  return material;
}
