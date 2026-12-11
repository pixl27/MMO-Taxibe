// Crew roles (M8, design notes 1.20). Crews only know the driver; other roles (the receveur, M30)
// are registered by their own modules, so a role can be removed without touching crews.
export const DRIVER_ROLE = 'driver';

/** A role id: lowercase letters, e.g. 'driver', 'receveur'. */
export type CrewRoleId = string;

/** What a role is, as its module registers it. */
export interface CrewRoleDefinition {
  readonly id: CrewRoleId;
  /** Translation key of its name (start box). */
  readonly nameKey: string;
  /** Collects fares by hand: a bus with this role on board doesn't collect on boarding. */
  readonly collectsFares: boolean;
}

/** The driver: every bus has one; it doesn't collect fares by hand. */
export const DRIVER: CrewRoleDefinition = {
  id: DRIVER_ROLE,
  nameKey: 'crew.roles.driver',
  collectsFares: false,
};

const ROLE_ID = /^[a-z]{1,24}$/;

export function isRoleId(value: unknown): value is CrewRoleId {
  return typeof value === 'string' && ROLE_ID.test(value);
}
