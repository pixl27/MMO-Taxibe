import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { yawOf } from './yaw.ts';

describe('yawOf', () => {
  it('reads the turn around the vertical axis', () => {
    const up = new Vector3(0, 1, 0);
    for (const yaw of [0, 0.5, Math.PI / 2, -2, 3]) {
      expect(yawOf(new Quaternion().setFromAxisAngle(up, yaw))).toBeCloseTo(yaw);
    }
  });

  it('ignores a little pitch and roll', () => {
    const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 1);
    q.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.1));
    expect(yawOf(q)).toBeCloseTo(1, 5);
  });
});
