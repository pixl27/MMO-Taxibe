// Atom: the crew roles this client offers in the start box: the driver, plus the roles other
// modules register with crewRoleRegistered (the receveur, M30). Same rule as the server's list.
import { DRIVER, type CrewRoleDefinition } from '@taxibe/shared';

export interface RoleRegistry {
  add(role: CrewRoleDefinition): void;
  /** Driver first, then in registration order. */
  list(): readonly CrewRoleDefinition[];
}

export function createRoleRegistry(): RoleRegistry {
  const roles = new Map<string, CrewRoleDefinition>([[DRIVER.id, DRIVER]]);
  return {
    add(role) {
      if (roles.has(role.id)) throw new Error(`Crew role "${role.id}" is registered twice`);
      roles.set(role.id, role);
    },
    list: () => [...roles.values()],
  };
}
