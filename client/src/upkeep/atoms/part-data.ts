// Atom: parts and levels of every car (shared/data/upkeep/<vehicle id>.json), bundled into the
// client at build time. They are validated by `pnpm validate` (CI), so the client doesn't ship
// Zod; what the schema fills in by default is filled in here.
import type { CarSetup } from '@taxibe/shared';

type RawPart = Omit<CarSetup['parts'][number], 'requires' | 'conflicts'> &
  Partial<Pick<CarSetup['parts'][number], 'requires' | 'conflicts'>>;
type RawSetup = Omit<CarSetup, 'parts'> & { readonly parts: readonly RawPart[] };

const files = import.meta.glob<RawSetup>('../../../../shared/data/upkeep/*.json', {
  eager: true,
  import: 'default',
});

const setups = new Map(
  Object.values(files).map((raw): [string, CarSetup] => [
    raw.vehicle,
    { ...raw, parts: raw.parts.map((part) => ({ requires: {}, conflicts: [], ...part })) },
  ]),
);

/** What this car can get at the garage, or undefined if it has no setup file. */
export function carSetup(vehicleId: string): CarSetup | undefined {
  return setups.get(vehicleId);
}
