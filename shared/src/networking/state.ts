// What goes over the wire (Colyseus schemas, shared by server and client).
// @colyseus/schema is already part of the client SDK, so this adds nothing to the download.
// Declared with schema() instead of decorators: Node's type stripping has no decorators.
import { schema, t, type SchemaType } from '@colyseus/schema';

/** The test room every player joins (MVP: one room for the closed circuit). */
export const WORLD_ROOM = 'world';

/** One fixed step of player input. Each axis fits in one byte (8-bit quantized). */
export const MoveInput = schema(
  {
    /** -1 (full brake / reverse) to 1 (full throttle). */
    throttle: t.quantized({ min: -1, max: 1, bits: 8 }).default(0),
    /** -1 (full left) to 1 (full right). */
    steer: t.quantized({ min: -1, max: 1, bits: 8 }).default(0),
    handbrake: t.boolean().default(false),
    /** Asks to put the vehicle back on its wheels (one step only). */
    reset: t.boolean().default(false),
  },
  'MoveInput',
);
export type MoveInput = SchemaType<typeof MoveInput>;

// Wire ranges of the vehicle motion. Beyond them a value is clamped: far above what a van does.
/** Unit: m/s (252 km/h). */
export const MAX_SPEED = 70;
/** Unit: rad/s. */
const MAX_SPIN = 20;
/** Front wheel angle. Unit: radians. */
const MAX_STEER = 1;
const quaternionPart = () => t.quantized({ min: -1, max: 1, bits: 16 });
const velocity = () => t.quantized({ min: -MAX_SPEED, max: MAX_SPEED, bits: 16 });
const spin = () => t.quantized({ min: -MAX_SPIN, max: MAX_SPIN, bits: 16 });

/**
 * A player as every client sees it, in meters. With driving on the server, the full vehicle
 * state too (rotation, velocities, wheel angle), so the client's prediction can restart from it.
 * About 50 bytes per moving player per patch (design-notes 1.17 has the bandwidth budget).
 */
export const PlayerState = schema(
  {
    name: t.string().default(''),
    // Defaults matter: a field never set is not sent, and arrives as null on the client
    x: t.float32().default(0),
    y: t.float32().default(0),
    z: t.float32().default(0),
    /** Radians, 0 = facing +z. 16 bits on the wire. */
    heading: t.angle().default(0),
    /** Rotation quaternion (16 bits each); renormalize after reading. */
    qx: quaternionPart().default(0),
    qy: quaternionPart().default(0),
    qz: quaternionPart().default(0),
    qw: quaternionPart().default(1),
    /** Linear velocity. Unit: m/s. */
    vx: velocity().default(0),
    vy: velocity().default(0),
    vz: velocity().default(0),
    /** Angular velocity. Unit: rad/s. */
    wx: spin().default(0),
    wy: spin().default(0),
    wz: spin().default(0),
    /** Front wheel angle; positive turns left. Unit: radians. */
    steer: t.quantized({ min: -MAX_STEER, max: MAX_STEER, bits: 16 }).default(0),
    /** False while the player's connection is dropped and the seat is held. */
    connected: t.boolean().default(true),
    /**
     * False for a player who doesn't drive a vehicle of their own (e.g. a receveur). Set by a
     * world feature when the player joins; world movement gives such a player no vehicle.
     */
    hasVehicle: t.boolean().default(true),
    /** Session id of the player whose vehicle this one rides in ('' for none): their pose follows it. */
    ridesWith: t.string().default(''),
  },
  'PlayerState',
);
export type PlayerState = SchemaType<typeof PlayerState>;

export const WorldState = schema({ players: t.map(PlayerState) }, 'WorldState');
export type WorldState = SchemaType<typeof WorldState>;

/** What a client sends when joining. Validated by the server (never trusted). */
export interface JoinOptions {
  /** Simple test login (M5), replaced by accounts (M15). Shown as plain text only. */
  readonly name: string;
  /**
   * What the player asked to be (e.g. `{ role: 'driver' }`). Networking passes it through
   * unread; the world features that care validate it (rule 16).
   */
  readonly crew?: unknown;
}
