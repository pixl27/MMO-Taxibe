// The receveur role (M30, design notes 1.20), registered with crews by this module. Removing
// the receveur module leaves a drivers-only game: every bus then collects fares on boarding.
import type { CrewRoleDefinition } from '../crew/index.ts';

export const RECEVEUR_ROLE = 'receveur';

export const RECEVEUR: CrewRoleDefinition = {
  id: RECEVEUR_ROLE,
  nameKey: 'receveur.role',
  collectsFares: true,
};
