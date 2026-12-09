// Seeded random numbers (CLAUDE.md rule 12): the same seed always gives the same sequence,
// on every device. Never use Math.random() for anything that must be reproducible.

export interface Rng {
  /** Float in [0, 1). */
  next(): number;
  /** Integer in [min, max], both included. */
  int(min: number, max: number): number;
  /** Float in [min, max). */
  float(min: number, max: number): number;
  /** True with the given probability (0 to 1). */
  chance(probability: number): boolean;
  /** One item of a non-empty list. */
  pick<T>(items: readonly T[]): T;
  /** An independent generator derived from this seed and a label, e.g. rng.fork('weather'). */
  fork(label: string): Rng;
}

// Algorithm constants (not tunable values): cyrb53-style string hash and mulberry32 generator.
const HASH_PRIME_A = 2654435761;
const HASH_PRIME_B = 1597334677;
const HASH_MIX_A = 2246822507;
const HASH_MIX_B = 3266489909;
const MULBERRY_INCREMENT = 0x6d2b79f5;
const UINT32_RANGE = 4294967296;

/** Hash a string seed into a 32-bit unsigned integer. */
export function hashSeed(seed: string): number {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < seed.length; i++) {
    const code = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, HASH_PRIME_A);
    h2 = Math.imul(h2 ^ code, HASH_PRIME_B);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), HASH_MIX_A) ^ Math.imul(h2 ^ (h2 >>> 13), HASH_MIX_B);
  h2 = Math.imul(h2 ^ (h2 >>> 16), HASH_MIX_A) ^ Math.imul(h1 ^ (h1 >>> 13), HASH_MIX_B);
  return (h1 ^ h2) >>> 0;
}

export function createRng(seed: string | number): Rng {
  const seedText = String(seed);
  let state = hashSeed(seedText);

  const next = (): number => {
    state = (state + MULBERRY_INCREMENT) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / UINT32_RANGE;
  };

  return {
    next,
    int(min, max) {
      if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
        throw new RangeError(`rng.int needs integers with min <= max, got ${min}, ${max}`);
      }
      return min + Math.floor(next() * (max - min + 1));
    },
    float(min, max) {
      if (max < min) throw new RangeError(`rng.float needs min <= max, got ${min}, ${max}`);
      return min + next() * (max - min);
    },
    chance(probability) {
      if (probability < 0 || probability > 1) {
        throw new RangeError(`rng.chance needs a probability from 0 to 1, got ${probability}`);
      }
      return next() < probability;
    },
    pick(items) {
      if (items.length === 0) throw new RangeError('rng.pick needs a non-empty list');
      return items[Math.floor(next() * items.length)] as (typeof items)[number];
    },
    fork(label) {
      return createRng(`${seedText}/${label}`);
    },
  };
}
