// Atom: cooperatives (shared/data/coops/), bundled into the client at build time. They are
// validated by `pnpm validate` (CI), so the client doesn't ship Zod.
import type { Cooperative } from '@taxibe/shared';

const files = import.meta.glob<Cooperative>('../../../../shared/data/coops/*.json', {
  eager: true,
  import: 'default',
});

/** Every cooperative, sorted by id so the house order never depends on the file system. */
export const COOPS: readonly Cooperative[] = Object.values(files).sort((a, b) =>
  a.id.localeCompare(b.id),
);
