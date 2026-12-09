import { describe, expect, it } from 'vitest';
import { createRng, hashSeed } from './random.ts';

const SAMPLE = 20;
const sample = (seed: string | number): number[] => {
  const rng = createRng(seed);
  return Array.from({ length: SAMPLE }, () => rng.next());
};

describe('createRng', () => {
  it('gives the same sequence for the same seed', () => {
    expect(sample('building-123')).toEqual(sample('building-123'));
  });

  it('gives different sequences for different seeds', () => {
    expect(sample('a')).not.toEqual(sample('b'));
  });

  it('treats numeric and string seeds alike', () => {
    expect(sample(42)).toEqual(sample('42'));
  });

  it('keeps every value in range', () => {
    const rng = createRng('range');
    for (let i = 0; i < 1000; i++) {
      const f = rng.next();
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThan(1);
      const n = rng.int(3, 7);
      expect(Number.isInteger(n) && n >= 3 && n <= 7).toBe(true);
    }
  });

  it('reaches both ends of an integer range', () => {
    const rng = createRng('ends');
    const seen = new Set(Array.from({ length: 200 }, () => rng.int(1, 3)));
    expect([...seen].sort()).toEqual([1, 2, 3]);
  });

  it('forks into independent, reproducible generators', () => {
    const a = createRng('city').fork('weather');
    const b = createRng('city').fork('weather');
    const c = createRng('city').fork('traffic');
    expect(a.next()).toBe(b.next());
    expect(createRng('city').fork('weather').next()).not.toBe(c.next());
  });

  it('rejects invalid arguments', () => {
    const rng = createRng('bad');
    expect(() => rng.int(5, 1)).toThrow(RangeError);
    expect(() => rng.int(1.5, 3)).toThrow(RangeError);
    expect(() => rng.chance(1.2)).toThrow(RangeError);
    expect(() => rng.pick([])).toThrow(RangeError);
  });

  it('always or never succeeds at the probability limits', () => {
    const rng = createRng('chance');
    expect(Array.from({ length: 50 }, () => rng.chance(1)).every(Boolean)).toBe(true);
    expect(Array.from({ length: 50 }, () => rng.chance(0)).some(Boolean)).toBe(false);
  });
});

describe('hashSeed', () => {
  it('is stable and unsigned 32-bit', () => {
    expect(hashSeed('taxi-be')).toBe(hashSeed('taxi-be'));
    expect(hashSeed('taxi-be')).toBeGreaterThanOrEqual(0);
    expect(hashSeed('taxi-be')).toBeLessThan(2 ** 32);
  });
});
