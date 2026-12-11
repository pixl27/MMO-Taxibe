// Events of Networking (M5). Other modules react to connections through these,
// never through Colyseus directly.
import { defineEvent } from '../core/events.ts';
import type { PlayerState } from './state.ts';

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
export const connectRequested = defineEvent<{
  readonly name: string;
  /** The crew choice sent with the join (crews, M8); Networking passes it on unread. */
  readonly crew?: unknown;
}>('networking.connectRequested');
/** Ask the client module to leave the room. */
export const disconnectRequested = defineEvent<Record<string, never>>(
  'networking.disconnectRequested',
);
/** One player as drawn this frame: smoothed for others, predicted for the local player. */
export interface PlayerView {
  readonly sessionId: string;
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly heading: number;
  /** Rotation quaternion, normalized. */
  readonly qx: number;
  readonly qy: number;
  readonly qz: number;
  readonly qw: number;
  readonly connected: boolean;
  readonly local: boolean;
  /** False for a player without a vehicle of their own (e.g. a receveur riding a bus). */
  readonly hasVehicle: boolean;
  /** Session id of the player whose vehicle they ride in ('' for none). */
  readonly ridesWith: string;
}

/**
 * Emitted once per rendered frame while in a room. The array is reused between frames:
 * read it during the event, don't keep it.
 */
export const playersRendered = defineEvent<{ readonly players: readonly PlayerView[] }>(
  'networking.playersRendered',
);

/**
 * A module sends one of its own messages to the server (e.g. `crew.takeSeat`). The server's
 * world feature that registered the type handles it; payloads are checked there (rule 16).
 */
export const messageToServer = defineEvent<{ readonly type: string; readonly payload: unknown }>(
  'networking.messageToServer',
);
/** A message from the server to this client (e.g. `crew.seatRefused`). Payload unchecked. */
export const messageFromServer = defineEvent<{ readonly type: string; readonly payload: unknown }>(
  'networking.messageFromServer',
);

/** The local player's input for the next steps (e.g. from driving or touch controls). */
export interface MoveIntent {
  /** -1 (full brake / reverse) to 1 (full throttle). */
  readonly throttle: number;
  /** -1 (full left) to 1 (full right). */
  readonly steer: number;
  readonly handbrake?: boolean;
  /** Put the vehicle back on its wheels: sent with the next step only. */
  readonly reset?: boolean;
}
export const moveIntentChanged = defineEvent<MoveIntent>('networking.moveIntentChanged');

/** One step of input as the server received it (MoveInput's fields). */
export interface MoveCommand {
  readonly throttle: number;
  readonly steer: number;
  readonly handbrake: boolean;
  readonly reset: boolean;
}

/** A rendered pose: position (meters) and rotation quaternion. A type, not an interface, so it
 *  fits records of numbers (what the prediction smooths). */
export type PoseFields = {
  x: number;
  y: number;
  z: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
};

/**
 * The local player's vehicle, run by the client's prediction while in a room: the session
 * steps it with each input it sends, puts it back in the server's state when the server
 * answers, then replays the inputs the server has not handled yet. Offered by driving.
 */
export interface PredictedVehicle {
  /** Called with true when the session starts driving it, false when it stops. */
  attach(online: boolean): void;
  /** One fixed step of `dtSeconds`. `live` is false while replaying after a correction. */
  step(command: MoveCommand, dtSeconds: number, live: boolean): void;
  /** Puts the vehicle in the server's state: the local player's synced fields. */
  adopt(player: Readonly<PlayerState>): void;
  /** The vehicle's current pose. May return the same object each call. */
  pose(): PoseFields;
}

/** Driving offers the local vehicle (undefined when it goes away). The latest one is used. */
export const localVehicleOffered = defineEvent<{ readonly vehicle: PredictedVehicle | undefined }>(
  'networking.localVehicleOffered',
);
