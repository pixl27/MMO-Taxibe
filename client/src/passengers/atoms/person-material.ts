// Atom: the material of stand-in people (TSL, runs on WebGPU and WebGL 2). Unlit, so riders read
// in a dark bus and it costs less than lit shading on a phone, with a fixed fake shading so the
// boxes read as shapes. Each vertex's `part` picks its color: skin, shirt and trousers come from
// per-person (instanced) attributes, hair and shoes are shared. An idle sway moves the upper body
// from side to side in the vertex shader (no work on the CPU), each person from their own phase.
import { Color, InstancedBufferAttribute, Vector3 } from 'three';
import {
  attribute,
  clamp,
  dot,
  float,
  instancedBufferAttribute,
  normalWorld,
  positionLocal,
  select,
  sin,
  time,
  uniform,
  vec3,
} from 'three/tsl';
import { MeshBasicNodeMaterial } from 'three/webgpu';
import type { PassengersConfig } from '@taxibe/shared';
import { PERSON_PARTS } from './person-geometry.ts';

/** Where the fake light comes from (above, a little to the front and side). */
const LIGHT = new Vector3(0.35, 1, 0.25).normalize();

/** Per-person values, one entry per instance (written by the people mesh). */
export interface PersonAttributes {
  /** Linear RGB. */
  readonly skin: InstancedBufferAttribute;
  readonly shirt: InstancedBufferAttribute;
  readonly pants: InstancedBufferAttribute;
  /** Sway phase. Unit: radians. */
  readonly phase: InstancedBufferAttribute;
}

export function createPersonAttributes(capacity: number): PersonAttributes {
  const vec3s = () => new InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
  return {
    skin: vec3s(),
    shirt: vec3s(),
    pants: vec3s(),
    phase: new InstancedBufferAttribute(new Float32Array(capacity), 1),
  };
}

function linear(hex: string) {
  const c = new Color(hex);
  return uniform(new Vector3(c.r, c.g, c.b));
}

/** `swayHeight`: height of the head's top above the origin (the sway grows up to it). */
export function createPersonMaterial(
  people: PassengersConfig['people'],
  attributes: PersonAttributes,
  swayHeight: number,
): MeshBasicNodeMaterial {
  const part = attribute('part', 'float');
  const skin = instancedBufferAttribute<'vec3'>(attributes.skin, 'vec3');
  const shirt = instancedBufferAttribute<'vec3'>(attributes.shirt, 'vec3');
  const pants = instancedBufferAttribute<'vec3'>(attributes.pants, 'vec3');
  const phase = instancedBufferAttribute<'float'>(attributes.phase, 'float');
  const hair = linear(people.hairColor);
  const shoes = linear(people.shoesColor);
  const below = (code: number) => part.lessThan(float(code + 0.5));
  const color = vec3(
    select(
      below(PERSON_PARTS.skin),
      skin,
      select(
        below(PERSON_PARTS.hair),
        hair,
        select(below(PERSON_PARTS.shirt), shirt, select(below(PERSON_PARTS.pants), pants, shoes)),
      ),
    ),
  );
  const light = dot(normalWorld, vec3(LIGHT.x, LIGHT.y, LIGHT.z))
    .mul(0.5)
    .add(0.5);
  const shading = uniform(people.shading);
  const material = new MeshBasicNodeMaterial();
  material.colorNode = color.mul(float(1).sub(shading).add(shading.mul(light)));
  // Sway: nothing at the feet, the full amount at the top of the head
  const lean = float(clamp(positionLocal.y.div(swayHeight), 0, 1));
  const sway = sin(time.mul(people.swayRadiansPerSecond).add(phase))
    .mul(people.swayMeters)
    .mul(lean);
  material.positionNode = positionLocal.add(vec3(sway, 0, 0));
  return material;
}
