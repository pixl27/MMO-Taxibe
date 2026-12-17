// Atom: a low-poly stand-in person made of boxes (head, hair, neck, torso, arms, hands, legs,
// shoes), standing or seated, facing +Z. Each vertex says which part it belongs to (`part`
// attribute: PERSON_PARTS), so one material colors skin, hair, shirt, trousers and shoes per
// person. Standing: feet at the origin. Seated: the origin is on the seat, under the hips; the
// legs go forward and down to the floor. About 170 triangles.
import { BoxGeometry, Float32BufferAttribute, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PassengersConfig } from '@taxibe/shared';

export const PERSON_PARTS = { skin: 0, hair: 1, shirt: 2, pants: 3, shoes: 4 } as const;
type Part = (typeof PERSON_PARTS)[keyof typeof PERSON_PARTS];
type Body = PassengersConfig['people']['body'];
export type PersonPose = 'standing' | 'seated';

// Shape details (fixed proportions of the stand-in, not tuning values)
/** Gap between an arm and the torso, as a fraction of the leg's width. */
const ARM_GAP = 0.02;
/** Share of the torso's height that is the (narrower) waist. */
const WAIST_SHARE = 0.45;
/** Neck width, as a multiple of its height. */
const NECK_WIDTH = 1.6;
/** How far down the back of the head the hair goes, as a share of the head. */
const HAIR_BACK = 0.6;
/** Hand width, as a share of the arm's. */
const HAND_WIDTH = 0.9;

/** A box of size (w, h, d) whose bottom centre is at (x, y, z). */
function box(w: number, h: number, d: number, x: number, y: number, z: number, part: Part) {
  const geometry = new BoxGeometry(w, h, d).translate(x, y + h / 2, z);
  const count = geometry.getAttribute('position').count;
  geometry.setAttribute('part', new Float32BufferAttribute(new Array(count).fill(part), 1));
  return geometry;
}

/** Height of the top of the head above the origin. Unit: meters. */
export function headTop(body: Body, pose: PersonPose): number {
  const top = body.shoulderHeight + body.neckMeters + body.headMeters + body.hairMeters;
  return pose === 'standing' ? top : top - body.hipHeight;
}

export function personGeometry(body: Body, pose: PersonPose): BufferGeometry {
  const b = body;
  // Seated, everything above the hips sits on the seat: lower it by the hip height
  const hips = pose === 'standing' ? b.hipHeight : 0;
  const torso = b.shoulderHeight - b.hipHeight;
  const waist = torso * WAIST_SHARE;
  const legX = (b.waistWidth - b.legWidth) / 2;
  const armX = b.shoulderWidth / 2 + b.armWidth / 2 + ARM_GAP * b.legWidth;
  const sleeve = b.armLength - b.handMeters;
  const shoulder = hips + torso;
  const neck = shoulder + b.neckMeters;
  const parts: BufferGeometry[] = [
    // Torso: waist then chest
    box(b.waistWidth, waist, b.torsoDepth, 0, hips, 0, PERSON_PARTS.shirt),
    box(b.shoulderWidth, torso - waist, b.torsoDepth, 0, hips + waist, 0, PERSON_PARTS.shirt),
    box(
      b.neckMeters * NECK_WIDTH,
      b.neckMeters,
      b.neckMeters * NECK_WIDTH,
      0,
      shoulder,
      0,
      PERSON_PARTS.skin,
    ),
    box(b.headMeters, b.headMeters, b.headMeters, 0, neck, 0, PERSON_PARTS.skin),
    // Hair: a cap over the top and the back of the head
    box(
      b.headMeters + b.hairMeters,
      b.hairMeters,
      b.headMeters + b.hairMeters,
      0,
      neck + b.headMeters,
      -b.hairMeters / 2,
      PERSON_PARTS.hair,
    ),
    box(
      b.headMeters + b.hairMeters,
      b.headMeters * HAIR_BACK,
      b.hairMeters,
      0,
      neck + b.headMeters * (1 - HAIR_BACK),
      -(b.headMeters + b.hairMeters) / 2,
      PERSON_PARTS.hair,
    ),
  ];
  for (const side of [-1, 1]) {
    // Arms hang beside the torso (seated, onto the thighs)
    parts.push(
      box(b.armWidth, sleeve, b.armWidth, side * armX, shoulder - sleeve, 0, PERSON_PARTS.shirt),
      box(
        b.armWidth * HAND_WIDTH,
        b.handMeters,
        b.armWidth * HAND_WIDTH,
        side * armX,
        shoulder - b.armLength,
        0,
        PERSON_PARTS.skin,
      ),
    );
    if (pose === 'standing') {
      const leg = b.hipHeight - b.shoeHeight;
      parts.push(
        box(b.legWidth, leg, b.legWidth, side * legX, b.shoeHeight, 0, PERSON_PARTS.pants),
        box(
          b.legWidth,
          b.shoeHeight,
          b.footLength,
          side * legX,
          0,
          (b.footLength - b.legWidth) / 2,
          PERSON_PARTS.shoes,
        ),
      );
    } else {
      // Thighs forward on the seat, shins down to the floor, feet on it
      const knee = b.thighLength - b.legWidth / 2;
      const shin = b.seatToFloor - b.shoeHeight;
      parts.push(
        box(
          b.legWidth,
          b.legWidth,
          b.thighLength,
          side * legX,
          0,
          b.thighLength / 2 - b.legWidth / 2,
          PERSON_PARTS.pants,
        ),
        box(
          b.legWidth,
          shin + b.legWidth,
          b.legWidth,
          side * legX,
          -shin,
          knee,
          PERSON_PARTS.pants,
        ),
        box(
          b.legWidth,
          b.shoeHeight,
          b.footLength,
          side * legX,
          -b.seatToFloor,
          knee + (b.footLength - b.legWidth) / 2,
          PERSON_PARTS.shoes,
        ),
      );
    }
  }
  const merged = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return merged;
}
