import { describe, expect, it } from 'vitest';
import type { VehicleInterior } from '@taxibe/shared';
import { cabinSeats } from './cabin-seats.ts';

const interior = {
  floorY: 0.6,
  spots: [
    { kind: 'seat', position: [0.5, 0.95, 1], yaw: 0 },
    { kind: 'stand', position: [0, 0.6, 0], yaw: 1 },
    { kind: 'seat', position: [-0.5, 0.65, -1], yaw: Math.PI },
  ],
} as unknown as VehicleInterior;

describe('cabin seats', () => {
  it('puts a seat at each seat place, with its base down to the floor', () => {
    const seats = cabinSeats(interior, -0.1, 0.08);
    expect(seats).toHaveLength(2);
    expect(seats[0]).toMatchObject({ x: 0.5, z: 1, yaw: 0 });
    expect(seats[0]!.y).toBeCloseTo(0.85);
    expect(seats[0]!.baseHeight).toBeCloseTo(0.27);
    expect(seats[1]!.yaw).toBeCloseTo(Math.PI);
  });

  it('gives no base to a seat too low for one', () => {
    expect(cabinSeats(interior, 0, 0.08)[1]!.baseHeight).toBe(0);
  });
});
