import { describe, expect, it } from 'vitest';
import { routeGuide } from './route-guide.ts';
import type { GroundPoint } from './route-loop.ts';

// 100 m square, driven +X, +Z, -X, -Z
const path: GroundPoint[] = [
  [0, 0],
  [100, 0],
  [100, 100],
  [0, 100],
];
const o = { lookahead: 20, onRouteDistance: 5 };

describe('routeGuide', () => {
  it('heads straight for the target when the bus is off the loop', () => {
    expect(routeGuide(path, [50, 50], [100, 50], o)).toEqual([100, 50]);
  });

  it('looks ahead along the loop in the driving direction', () => {
    expect(routeGuide(path, [10, 1], [100, 50], o)).toEqual([30, 0]);
  });

  it('turns the corner with the loop', () => {
    expect(routeGuide(path, [95, 0], [100, 50], o)).toEqual([100, 15]);
  });

  it('stops at the target when it is closer than the lookahead', () => {
    expect(routeGuide(path, [100, 40], [100, 50], o)).toEqual([100, 50]);
  });

  it('goes around the loop for a target just behind the bus', () => {
    expect(routeGuide(path, [60, 0], [50, 0], o)).toEqual([80, 0]);
  });
});
