// What clients see of passengers (Colyseus schema, synced in the world room's `passengers`
// map, keyed by passenger id). Lean on purpose: a waiting passenger's position never changes,
// so after it appears only boarding and fare changes are sent.
import { schema, t, type SchemaType } from '@colyseus/schema';
import type { PassengerPhase } from './simulation.ts';

/** Phase on the wire (one byte). */
export const PHASE_CODES: Readonly<Record<PassengerPhase, number>> = { waiting: 0, riding: 1 };

export const PassengerState = schema(
  {
    variantId: t.string().default(''),
    // Defaults matter: a field never set is not sent, and arrives as null on the client
    x: t.float32().default(0),
    z: t.float32().default(0),
    phase: t.uint8().default(PHASE_CODES.waiting),
    /** The bus (player session id, for now) they ride; '' while waiting. */
    busId: t.string().default(''),
    /** Place in the bus, in the interior's fill order (seats first); -1 while waiting. */
    place: t.int8().default(-1),
    paid: t.boolean().default(false),
    stopRequested: t.boolean().default(false),
  },
  'PassengerState',
);
export type PassengerState = SchemaType<typeof PassengerState>;

/** Field name of the passengers map on the world room's state. */
export const PASSENGERS_STATE_FIELD = 'passengers';
