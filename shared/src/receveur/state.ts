// What clients see of receveurs (Colyseus schema, synced in the world room): one entry per bus
// that has a receveur, so others can draw them inside it.
import { schema, t, type SchemaType } from '@colyseus/schema';

export const ReceveurState = schema(
  {
    sessionId: t.string(),
    firstPerson: t.boolean().default(false),
    /** Stepped out of the bus (at a stop): x, z, yaw are then in the world, not the bus frame. */
    outside: t.boolean().default(false),
    /** Position and facing: in the bus frame aboard, in the world outside (meters, radians). */
    x: t.float32().default(0),
    z: t.float32().default(0),
    yaw: t.float32().default(0),
  },
  'ReceveurState',
);
export type ReceveurState = SchemaType<typeof ReceveurState>;

/** Field name on the world room's state: receveurs by bus id. */
export const RECEVEURS_STATE_FIELD = 'receveurs';
