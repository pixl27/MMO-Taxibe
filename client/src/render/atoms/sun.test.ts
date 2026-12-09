import { describe, expect, it } from 'vitest';
import { sunOffset } from './sun.ts';

const sun = { color: '#ffffff', intensity: 1, distance: 10 };

describe('sunOffset', () => {
  it('puts a 90° sun straight overhead', () => {
    const o = sunOffset({ ...sun, elevationDegrees: 90, azimuthDegrees: 0 });
    expect(o.y).toBeCloseTo(10);
    expect(o.x).toBeCloseTo(0);
  });

  it('keeps the light at the configured distance', () => {
    expect(sunOffset({ ...sun, elevationDegrees: 50, azimuthDegrees: 35 }).length()).toBeCloseTo(
      10,
    );
  });
});
