// Atom: the garage the player walks into (shared/data/garages/), bundled at build time and
// validated by `pnpm validate` (CI).
import type { GarageLevel } from '@taxibe/shared';
import garage from '../../../../shared/data/garages/tana.json' with { type: 'json' };

export const GARAGE = garage as unknown as GarageLevel;
