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
  },
  'MoveInput',
);
export type MoveInput = SchemaType<typeof MoveInput>;

/** A player as every client sees it. Position on the ground plane, in meters. */
export const PlayerState = schema(
  {
    name: t.string().default(''),
    // Defaults matter: a field never set is not sent, and arrives as null on the client
    x: t.float32().default(0),
    z: t.float32().default(0),
    /** Radians, 0 = facing +z. 16 bits on the wire. */
    heading: t.angle().default(0),
    /** False while the player's connection is dropped and the seat is held. */
    connected: t.boolean().default(true),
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
}
