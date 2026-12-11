// Events of the economy and day cycle (M9).
import { defineEvent } from '../core/events.ts';
import type { ClockReading, DayPhase } from './clock.ts';
import type { AccountId, LedgerEntry } from './ledger.ts';

// Server

/** Service started or night started (the world clock). Passengers stop boarding at night. */
export const dayPhaseChanged = defineEvent<{ readonly day: number; readonly phase: DayPhase }>(
  'economy.dayPhaseChanged',
);

/** A ledger entry was written. */
export const ledgerEntryAdded = defineEvent<LedgerEntry>('economy.ledgerEntryAdded');

/** A crew member's day was settled at night. Amounts are what was charged, in ariary. */
export const daySettled = defineEvent<{
  readonly account: AccountId;
  readonly day: number;
  readonly fuel: number;
  readonly versement: number;
  readonly balance: number;
}>('economy.daySettled');

// Client

/** What the local player sees of their money. Amounts in whole ariary. */
export interface WalletView {
  readonly balance: number;
  readonly earnedToday: number;
  readonly faresToday: number;
  /** Unit: meters (to the nearest 100). */
  readonly metersToday: number;
  /** The latest night settlement, if any. */
  readonly lastSettlement?: {
    readonly day: number;
    readonly fuel: number;
    readonly versement: number;
  };
}

/** The game clock changed (once per game minute) while in a room. */
export const gameClockChanged = defineEvent<ClockReading>('economy.gameClockChanged');

/** The local player's wallet changed while in a room. */
export const walletChanged = defineEvent<WalletView>('economy.walletChanged');
