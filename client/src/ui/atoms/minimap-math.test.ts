import { describe, expect, it } from 'vitest';
import { clampToSquare, toMinimap } from './minimap-math.ts';

const close = (p: readonly [number, number], q: readonly [number, number]): void => {
  expect(p[0]).toBeCloseTo(q[0]);
  expect(p[1]).toBeCloseTo(q[1]);
};

describe('minimap', () => {
  it('shows what is ahead of the bus at the top, whatever its heading', () => {
    // Facing +Z: a point 10 m ahead is 10 px up at scale 1
    close(toMinimap([0, 10], [0, 0], 0, 1), [0, -10]);
    // Facing +X (yaw π/2): ahead is +X
    close(toMinimap([15, 5], [5, 5], Math.PI / 2, 2), [0, -20]);
  });

  it("shows the bus's right-hand side on the right (Madagascar drives on the right)", () => {
    // Facing +Z, the right-hand side is -X
    close(toMinimap([-10, 0], [0, 0], 0, 1), [10, 0]);
  });

  it('pulls far points onto the edge, keeping their direction', () => {
    expect(clampToSquare([20, -5], 50)).toEqual({ point: [20, -5], clamped: false });
    const { point, clamped } = clampToSquare([200, -100], 50);
    expect(clamped).toBe(true);
    close(point, [50, -25]);
  });
});
