import { describe, expect, it } from 'vitest';
import { look, walk, wrapAngle, type WalkPose } from './walk.ts';

// A 1 m wide aisle, 4 m long, from z = 0 to 4
const aisle = {
  walkable: [
    [
      [0, 0],
      [1, 0],
      [1, 4],
      [0, 4],
    ] as [number, number][],
  ],
};

describe('walking inside the bus', () => {
  it('walks forward along the look direction and strafes to the left (+X)', () => {
    const pose: WalkPose = { x: 0.5, z: 1, yaw: 0, pitch: 0 };
    walk(pose, { forward: 1, strafe: 0 }, 1, 1.5, aisle);
    expect(pose).toMatchObject({ x: 0.5, z: 2.5 });
    walk(pose, { forward: 0, strafe: 1 }, 0.2, 1.5, aisle);
    expect(pose.x).toBeCloseTo(0.8);
  });

  it('goes no faster on a diagonal, and stops at the edge of the floor', () => {
    const pose: WalkPose = { x: 0.5, z: 1, yaw: 0, pitch: 0 };
    walk(pose, { forward: 1, strafe: 1 }, 0.1, 1, aisle);
    expect(Math.hypot(pose.x - 0.5, pose.z - 1)).toBeCloseTo(0.1);
    walk(pose, { forward: 0, strafe: 1 }, 10, 1, aisle);
    expect(pose.x).toBeCloseTo(1);
    walk(pose, { forward: 1, strafe: 0 }, 10, 1, aisle);
    expect(pose.z).toBeCloseTo(4);
  });

  it('turns facing left (yaw π/2) towards +X', () => {
    const pose: WalkPose = { x: 0.2, z: 1, yaw: Math.PI / 2, pitch: 0 };
    walk(pose, { forward: 1, strafe: 0 }, 0.5, 1, aisle);
    expect(pose.x).toBeCloseTo(0.7);
    expect(pose.z).toBeCloseTo(1);
  });

  it('keeps the yaw within a half turn either way and limits the pitch', () => {
    expect(wrapAngle(Math.PI * 3)).toBeCloseTo(Math.PI);
    expect(wrapAngle(-Math.PI * 1.5)).toBeCloseTo(Math.PI / 2);
    const pose: WalkPose = { x: 0, z: 0, yaw: 3, pitch: 0 };
    look(pose, 0.5, 2, 1.2);
    expect(pose.yaw).toBeCloseTo(3.5 - Math.PI * 2);
    expect(pose.pitch).toBe(1.2);
  });
});
