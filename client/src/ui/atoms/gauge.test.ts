import { describe, expect, it } from 'vitest';
import { dialMax, needleAngle, START, SWEEP } from './gauge.ts';

describe('gauge', () => {
  it('turns the needle from the start to the end of the sweep, clamped', () => {
    expect(needleAngle(0, 140)).toBe(START);
    expect(needleAngle(70, 140)).toBeCloseTo(START + SWEEP / 2);
    expect(needleAngle(200, 140)).toBe(START + SWEEP);
    expect(needleAngle(-10, 140)).toBe(START); // reversing: the needle rests at 0
  });

  it('ends the dial a little past the top value, on a whole step', () => {
    expect(dialMax(110, 1.15, 20)).toBe(140);
    expect(dialMax(5200, 1, 1000)).toBe(6000);
    expect(dialMax(6000, 1, 1000)).toBe(6000);
  });
});
