import { describe, expect, it } from 'vitest';
import type { CityRoute } from '@taxibe/shared';
import { createSidewalk } from './sidewalk.ts';

// A square loop; the terminus sign is 3 m to the right of the lane (driving +Z on x = 0)
const route: CityRoute = {
  id: 'test/loop',
  path: [
    [0, 0],
    [0, 100],
    [100, 100],
    [100, 0],
  ],
  stops: [{ id: 'stop-0', number: 0, position: [0, 50], sign: [-3, 50], yaw: 0 }],
};

describe('sidewalk', () => {
  it('puts a lane point on the same side and distance as the stop signs', () => {
    const sidewalk = createSidewalk(route);
    const [x, z] = sidewalk.spot(0, 20);
    expect(x).toBeCloseTo(-3);
    expect(z).toBeCloseTo(20);
    // Next side of the loop (driving +X on z = 100): the right is +Z
    const [x2, z2] = sidewalk.spot(40, 100);
    expect(x2).toBeCloseTo(40);
    expect(z2).toBeCloseTo(103);
  });

  it('finds the stop a passenger waits at', () => {
    const sidewalk = createSidewalk(route);
    expect(sidewalk.stopAt(0.5, 49, 2)).toBe(0);
    expect(sidewalk.stopAt(0, 20, 2)).toBe(-1);
  });
});
