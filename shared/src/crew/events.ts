// Events of crews (M8).
import { defineEvent } from '../core/events.ts';
import type { CrewRoleDefinition, CrewRoleId } from './roles.ts';

export interface CrewMemberRef {
  readonly roomId: string;
  readonly busId: string;
  readonly sessionId: string;
  /** The player's name (test login until accounts, M15). */
  readonly name: string;
  readonly role: CrewRoleId;
}

// Server and client

/**
 * A module adds a role to crews (at init). On the server it can then be joined; on the client
 * it's offered in the start box. Without any, the game has drivers only.
 */
export const crewRoleRegistered = defineEvent<CrewRoleDefinition>('crew.roleRegistered');

// Server

/** A player took a role in a bus. */
export const crewMemberJoined = defineEvent<CrewMemberRef>('crew.memberJoined');
/** A player left their role (left the game, or picked another bus). */
export const crewMemberLeft = defineEvent<CrewMemberRef>('crew.memberLeft');

// Client

/** The local player's place in a crew changed (undefined: not in a bus). */
export const localCrewChanged = defineEvent<
  { readonly busId: string; readonly role: CrewRoleId } | undefined
>('crew.localCrewChanged');
