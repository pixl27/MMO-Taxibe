// How many riders a bus carries: its vehicle's interior has that many places (design notes 1.20),
// so the bus interior editor alone decides it. Pure: interiors in, a lookup out.
import { interiorCapacity, type VehicleInterior } from '@taxibe/shared';

/**
 * A lookup from vehicle type to capacity. An unknown bus vehicle (no crews module) counts as
 * `drivenVehicle`, the one every player drives; a vehicle without an interior gets `fallback`.
 */
export function createCapacityLookup(
  interiors: Iterable<VehicleInterior>,
  drivenVehicle: string,
  fallback: number,
): (vehicleId: string | undefined) => number {
  const capacities = new Map<string, number>();
  for (const interior of interiors) capacities.set(interior.vehicleId, interiorCapacity(interior));
  return (vehicleId) => capacities.get(vehicleId ?? drivenVehicle) ?? fallback;
}
