// Small scalar helpers used by the driving rules.
export const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Moves `from` towards `to` by at most `delta`. */
export function moveToward(from: number, to: number, delta: number): number {
  if (Math.abs(to - from) <= delta) return to;
  return from + Math.sign(to - from) * delta;
}

export const KMH_PER_MPS = 3.6;
