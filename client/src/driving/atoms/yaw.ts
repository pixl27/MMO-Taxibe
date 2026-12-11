// Atom: the direction a rotation faces seen from above: its forward axis (+Z) projected on the
// ground. 0 = +Z, toward +X is positive (the city's yaw convention). Unit: radians.
export interface QuaternionLike {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly w: number;
}

export function yawOf(q: QuaternionLike): number {
  // Forward (0, 0, 1) rotated by q, x and z parts
  const fx = 2 * (q.x * q.z + q.w * q.y);
  const fz = 1 - 2 * (q.x * q.x + q.y * q.y);
  return Math.atan2(fx, fz);
}
