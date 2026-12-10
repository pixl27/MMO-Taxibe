// Atom: skins (shared/data/livery/), bundled into the client at build time. They are validated by
// `pnpm validate` (CI), so the client doesn't ship Zod.
import type { Skin } from '@taxibe/shared';

const files = import.meta.glob<Skin>('../../../../shared/data/livery/*.json', {
  eager: true,
  import: 'default',
});

/** Every skin, sorted by id so the garage order never depends on the file system. */
export const SKINS: readonly Skin[] = Object.values(files).sort((a, b) => a.id.localeCompare(b.id));
