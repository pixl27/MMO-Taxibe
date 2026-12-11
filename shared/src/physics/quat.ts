// Minimal quaternion math for the physics (plain {x, y, z, w} objects, so Rapier and Three.js
// quaternions can be passed in directly).
import { vec3, type Vec3 } from '../vehicles/vector.ts';

export interface Quat {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly w: number;
}

/** Rotation of `yaw` radians around +Y (0 = facing +Z). */
export function yawQuat(yaw: number): Quat {
  return { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) };
}

/** `v` rotated by the unit quaternion `q`. */
export function rotate(q: Quat, v: Vec3): Vec3 {
  // v' = v + w·t + q×t, with t = 2·(q×v)
  const tx = 2 * (q.y * v.z - q.z * v.y);
  const ty = 2 * (q.z * v.x - q.x * v.z);
  const tz = 2 * (q.x * v.y - q.y * v.x);
  return vec3(
    v.x + q.w * tx + (q.y * tz - q.z * ty),
    v.y + q.w * ty + (q.z * tx - q.x * tz),
    v.z + q.w * tz + (q.x * ty - q.y * tx),
  );
}

/** Heading of the rotated +Z axis on the ground plane. Unit: radians, 0 = facing +Z. */
export function yawOf(q: Quat): number {
  const f = rotate(q, vec3(0, 0, 1));
  return Math.atan2(f.x, f.z);
}

export function normalize(q: Quat): Quat {
  const length = Math.hypot(q.x, q.y, q.z, q.w) || 1;
  return { x: q.x / length, y: q.y / length, z: q.z / length, w: q.w / length };
}

/** Spherical interpolation from `a` to `b` (shortest path), normalized. */
export function slerp(a: Quat, b: Quat, t: number): Quat {
  let cos = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w;
  const sign = cos < 0 ? -1 : 1;
  cos *= sign;
  let ka = 1 - t;
  let kb = t * sign;
  // Nearly the same rotation: a plain lerp is exact enough and avoids dividing by ~0
  if (cos < 0.9995) {
    const angle = Math.acos(cos);
    const sin = Math.sin(angle);
    ka = Math.sin((1 - t) * angle) / sin;
    kb = (Math.sin(t * angle) / sin) * sign;
  }
  return normalize({
    x: a.x * ka + b.x * kb,
    y: a.y * ka + b.y * kb,
    z: a.z * ka + b.z * kb,
    w: a.w * ka + b.w * kb,
  });
}
