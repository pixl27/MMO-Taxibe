// Atom: a round or octagonal road sign plate, painted once into a small canvas. Its back shows
// the rim color, so one mesh draws both sides and the writing is never mirrored.
import {
  CanvasTexture,
  CircleGeometry,
  SRGBColorSpace,
  type BufferAttribute,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const FONT = 'system-ui, sans-serif';
/** A point of the texture inside the rim: the plate's edge at the bottom. */
const RIM_UV: readonly [number, number] = [0.5, 0.06];

/** Faces +Z. `sides`: 8 for a stop sign, many for a round one. */
export function plateGeometry(radius: number, sides: number): BufferGeometry {
  const front = new CircleGeometry(radius, sides, Math.PI / sides);
  const back = front.clone().rotateY(Math.PI);
  const uv = back.getAttribute('uv') as BufferAttribute;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, ...RIM_UV);
  const plate = mergeGeometries([front, back]);
  front.dispose();
  back.dispose();
  return plate;
}

export interface PlatePaint {
  readonly text: string;
  readonly ink: string;
  readonly fill: string;
  readonly rim: string;
  /** Text height and rim width, × the plate's diameter. */
  readonly textSize: number;
  readonly rimWidth: number;
}

export function plateTexture(px: number, paint: PlatePaint): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = px;
  const draw = canvas.getContext('2d') as CanvasRenderingContext2D;
  draw.fillStyle = paint.rim;
  draw.fillRect(0, 0, px, px);
  draw.fillStyle = paint.fill;
  draw.beginPath();
  draw.arc(px / 2, px / 2, px * (0.5 - paint.rimWidth), 0, Math.PI * 2);
  draw.fill();
  draw.fillStyle = paint.ink;
  draw.font = `800 ${px * paint.textSize}px ${FONT}`;
  draw.textAlign = 'center';
  draw.textBaseline = 'middle';
  draw.fillText(paint.text, px / 2, px / 2);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
