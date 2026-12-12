import { describe, expect, it } from 'vitest';
import { nearestCard, stepAround, stepCard } from './carousel-math.ts';

describe('carousel', () => {
  it('chooses the card nearest the middle of the view', () => {
    expect(nearestCard([100, 300, 500], 320)).toBe(1);
    expect(nearestCard([100, 300, 500], 900)).toBe(2);
    expect(nearestCard([], 10)).toBe(-1);
  });

  it('stops at the ends, and sections go round', () => {
    expect(stepCard(0, -1, 3)).toBe(0);
    expect(stepCard(2, 1, 3)).toBe(2);
    expect(stepCard(0, 1, 0)).toBe(0);
    expect(stepAround(0, -1, 7)).toBe(6);
    expect(stepAround(6, 1, 7)).toBe(0);
  });
});
