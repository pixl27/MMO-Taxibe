import { describe, expect, it } from 'vitest';
import { queueSpot } from './queue.ts';

describe('queue spots at a stop', () => {
  it('lines people waiting up behind the sign and people who got off ahead of it', () => {
    // Driving +X (yaw 90°): behind is -X, ahead is +X
    const yaw = Math.PI / 2;
    const [wx, wz] = queueSpot([10, 5], yaw, 1, 0.5, 'waiting');
    expect(wx).toBeCloseTo(9);
    expect(wz).toBeCloseTo(5);
    const [ax] = queueSpot([10, 5], yaw, 0, 0.5, 'alighted');
    expect(ax).toBeCloseTo(10.5);
  });
});
