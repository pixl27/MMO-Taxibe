// Atom: vehicle interiors (shared/data/vehicle-interiors/) and where the ground is under each
// vehicle type (for interior heights, from shared/data/vehicles/), bundled into the client at build
// time. Validated by `pnpm validate` (CI), so the client doesn't ship Zod.
import { groundInBody, type VehicleInterior, type VehicleSpec } from '@taxibe/shared';

const files = import.meta.glob<VehicleInterior>(
  '../../../../shared/data/vehicle-interiors/*.json',
  { eager: true, import: 'default' },
);
const interiors = new Map(Object.values(files).map((interior) => [interior.vehicleId, interior]));

/** The interior of a vehicle type, or undefined when it has none. */
export function vehicleInterior(vehicleId: string): VehicleInterior | undefined {
  return interiors.get(vehicleId);
}

const vehicleFiles = import.meta.glob<VehicleSpec>('../../../../shared/data/vehicles/*.json', {
  eager: true,
  import: 'default',
});
const grounds = new Map(
  Object.values(vehicleFiles).map((spec) => [spec.id, groundInBody(spec.wheels)]),
);

/** Height of the ground under a vehicle type at rest, in its body frame (0 when unknown). */
export function vehicleGround(vehicleId: string): number {
  return grounds.get(vehicleId) ?? 0;
}
