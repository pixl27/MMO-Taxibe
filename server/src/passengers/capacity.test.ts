import { describe, expect, it } from 'vitest';
import type { VehicleInterior } from '@taxibe/shared';
import { createCapacityLookup } from './capacity.ts';

const interior = (vehicleId: string, places: number) =>
  ({
    vehicleId,
    spots: Array.from({ length: places }, () => ({ kind: 'seat', position: [0, 0, 0], yaw: 0 })),
  }) as unknown as VehicleInterior;

describe('bus capacity', () => {
  const capacityOf = createCapacityLookup([interior('van', 28), interior('bus', 40)], 'van', 18);

  it("is the vehicle interior's number of places", () => {
    expect(capacityOf('van')).toBe(28);
    expect(capacityOf('bus')).toBe(40);
  });

  it('counts an unknown bus vehicle as the one everyone drives', () => {
    expect(capacityOf(undefined)).toBe(28);
  });

  it('falls back to the configured capacity for a vehicle without an interior', () => {
    expect(capacityOf('taxi-brousse')).toBe(18);
  });
});
