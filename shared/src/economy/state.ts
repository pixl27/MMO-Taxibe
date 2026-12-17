// What clients see of the economy (Colyseus schemas, synced in the world room). Lean: the clock
// is one whole number of seconds (clients compute the time from it and count between updates),
// and a wallet changes only when money or distance does.
import { schema, t, type SchemaType } from '@colyseus/schema';

export const ClockState = schema(
  {
    /** Real seconds since day 1 started (whole seconds; the client interpolates). */
    worldSeconds: t.uint32().default(0),
  },
  'ClockState',
);
export type ClockState = SchemaType<typeof ClockState>;

/**
 * One player's money, and today's numbers of the bus they're in. Visible to the room for now
 * (MVP); private views come with accounts.
 */
export const WalletState = schema(
  {
    balance: t.int32().default(0),
    earnedToday: t.int32().default(0),
    faresToday: t.uint16().default(0),
    /** Distance driven today. Unit: hectometers (100 m), so it changes rarely. */
    hectometersToday: t.uint16().default(0),
    /** 0 until the first night settlement. */
    settledDay: t.uint16().default(0),
    settledFuel: t.int32().default(0),
    settledFines: t.int32().default(0),
    settledVersement: t.int32().default(0),
    /** The player's share of their bus's day (negative for a losing day). */
    settledShare: t.int32().default(0),
  },
  'WalletState',
);
export type WalletState = SchemaType<typeof WalletState>;

/** Field names on the world room's state. */
export const CLOCK_STATE_FIELD = 'clock';
export const WALLETS_STATE_FIELD = 'wallets';
