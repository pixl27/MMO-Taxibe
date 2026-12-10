// Atom: every sound manifest (shared/data/audio/*.json), bundled at build time. They are
// validated by `pnpm validate` (CI), so the client doesn't ship Zod.
import type { Sound, SoundManifest } from '@taxibe/shared';

const files = import.meta.glob<SoundManifest>('../../../../shared/data/audio/*.json', {
  eager: true,
  import: 'default',
});

export const allSounds: ReadonlyMap<string, Sound> = new Map(
  Object.values(files).flatMap((manifest) => manifest.sounds.map((sound) => [sound.id, sound])),
);
