// Atom: the skills (shared/data/skills/), bundled into the client at build time. They are
// validated by `pnpm validate` (CI), so the client doesn't ship Zod.
import { skillCatalog, type SkillCatalog, type SkillFile } from '@taxibe/shared';

const files = import.meta.glob<SkillFile>('../../../../shared/data/skills/*.json', {
  eager: true,
  import: 'default',
});

/** Every skill by id, roles in order (driver, receveur, cooperative). */
export const SKILLS: SkillCatalog = skillCatalog(Object.values(files));
