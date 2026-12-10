// Atom: vehicle definitions (shared/data/vehicles/), bundled into the client at build time.
// They are validated by `pnpm validate` (CI), so the client doesn't ship Zod.
import type { VehicleSpec } from '@taxibe/shared';

const files = import.meta.glob<VehicleSpec>('../../../../shared/data/vehicles/*.json', {
  eager: true,
  import: 'default',
});
const specs = new Map(Object.values(files).map((spec) => [spec.id, spec]));

export function vehicleSpec(id: string): VehicleSpec {
  const spec = specs.get(id);
  if (!spec) throw new Error(`Unknown vehicle "${id}" (shared/data/vehicles/)`);
  return spec;
}
