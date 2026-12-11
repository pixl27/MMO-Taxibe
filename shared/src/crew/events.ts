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

/** A bus the local player can take a seat in (its seat for their role is free). */
export interface SeatChoice {
  readonly busId: string;
  /** The driver's name, to tell buses apart. */
  readonly driverName: string;
}

/**
 * The buses the local player can pick from changed. Undefined while there is nothing to pick:
 * a driver (they have their own bus), a seated player, or offline.
 */
export const seatChoicesChanged = defineEvent<
  { readonly role: CrewRoleId; readonly buses: readonly SeatChoice[] } | undefined
>('crew.seatChoicesChanged');
/** Ask to take the free seat of the local player's role in this bus (e.g. from the bus list). */
export const seatRequested = defineEvent<{ readonly busId: string }>('crew.seatRequested');
/** Ask to leave the local player's seat, to pick another bus. */
export const leaveSeatRequested = defineEvent<Record<string, never>>('crew.leaveSeatRequested');
/** The server refused a seat (taken meanwhile, or the bus left). */
export const seatRefused = defineEvent<{ readonly busId: string }>('crew.seatRefused');

/** The local player's place in a crew changed (undefined: not in a bus). */
export const localCrewChanged = defineEvent<
  { readonly busId: string; readonly role: CrewRoleId } | undefined
>('crew.localCrewChanged');
