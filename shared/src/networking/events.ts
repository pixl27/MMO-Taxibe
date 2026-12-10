// Events of Networking (M5). Other modules react to connections through these,
// never through Colyseus directly.
import { defineEvent } from '../core/events.ts';

export interface PlayerRef {
  readonly sessionId: string;
  readonly name: string;
}

// Server side: one event per change in a player's connection.
/** A player joined the room. */
export const playerConnected = defineEvent<PlayerRef>('networking.playerConnected');
/** A player's connection dropped; the seat is held for `reconnectSeconds`. */
export const playerDropped = defineEvent<PlayerRef>('networking.playerDropped');
/** A dropped player is back, with the same session. */
export const playerReconnected = defineEvent<PlayerRef>('networking.playerReconnected');
/** A player left for good (quit, kicked, or did not come back in time). */
export const playerLeft = defineEvent<PlayerRef>('networking.playerLeft');

// Client side.
export type ConnectionStatus =
  'offline' | 'connecting' | 'connected' | 'dropped' | 'reconnected' | 'failed';

export interface ConnectionStatusPayload {
  readonly status: ConnectionStatus;
  /** Set once connected: this client's player id in the room state. */
  readonly sessionId?: string;
  /** Translation key of the reason, for 'failed' (e.g. "networking.errors.roomFull"). */
  readonly reasonKey?: string;
}

/** The client's connection changed. */
export const connectionStatusChanged = defineEvent<ConnectionStatusPayload>(
  'networking.connectionStatusChanged',
);
/**
 * The client joined a room. `state` is the room's synced state (kept up to date by Colyseus):
 * modules that add state on the server (world features) read their own field from it.
 */
export const roomJoined = defineEvent<{ readonly sessionId: string; readonly state: unknown }>(
  'networking.roomJoined',
);

/** Ask the client module to connect (e.g. from the main menu). */
export const connectRequested = defineEvent<{ readonly name: string }>(
  'networking.connectRequested',
);
/** Ask the client module to leave the room. */
export const disconnectRequested = defineEvent<Record<string, never>>(
  'networking.disconnectRequested',
);
/** One player as drawn this frame: smoothed for others, predicted for the local player. */
export interface PlayerView {
  readonly sessionId: string;
  readonly name: string;
  readonly x: number;
  readonly z: number;
  readonly heading: number;
  readonly connected: boolean;
  readonly local: boolean;
}

/**
 * Emitted once per rendered frame while in a room. The array is reused between frames:
 * read it during the event, don't keep it.
 */
export const playersRendered = defineEvent<{ readonly players: readonly PlayerView[] }>(
  'networking.playersRendered',
);

/** The local player's input for the next steps (e.g. from driving or touch controls). */
export const moveIntentChanged = defineEvent<{ readonly throttle: number; readonly steer: number }>(
  'networking.moveIntentChanged',
);
