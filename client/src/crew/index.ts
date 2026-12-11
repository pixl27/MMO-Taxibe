// Public interface of crews (M8), client part. Events (in @taxibe/shared): seatChoicesChanged,
// localCrewChanged and seatRefused out; seatRequested and leaveSeatRequested in; roles are added
// with crewRoleRegistered. The start box reads the roles to offer with crewRoles().
import { DRIVER, type CrewRoleDefinition } from '@taxibe/shared';
import type { RoleRegistry } from './atoms/role-registry.ts';

let registry: RoleRegistry | undefined;

/** The roles a player can pick: the driver first, then those other modules registered. */
export function crewRoles(): readonly CrewRoleDefinition[] {
  return registry?.list() ?? [DRIVER];
}

/** Called by the crew module only. */
export function setRoleRegistry(value: RoleRegistry | undefined): void {
  registry = value;
}
