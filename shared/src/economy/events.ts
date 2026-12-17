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

export type PurchaseResult = 'paid' | 'noMoney' | 'failed';

/**
 * A module (e.g. the parts shop, M10) asks to take money from an account for something bought.
 * The economy checks the balance and writes the ledger row in one queued step, so two purchases
 * at once can't spend the same money, then answers with `done` exactly once.
 */
export const purchaseRequested = defineEvent<{
  readonly account: AccountId;
  /** Price, positive. Unit: whole ariary. */
  readonly amount: number;
  /** What was bought, for audits. */
  readonly ref: string;
  readonly done: (result: PurchaseResult) => void;
}>('economy.purchaseRequested');

/**
 * A bus fills up at the fuel station (M10). The bus pays (its crew shares the cost at night), so
 * it is always written, even when the bus earned nothing yet; `done` answers once it is in the
 * ledger.
 */
export const fuelPurchaseRequested = defineEvent<{
  /** The world room the bus is in (each room's economy feature answers its own). */
  readonly roomId: string;
  readonly bus: AccountId;
  /** Price, positive. Unit: whole ariary. */
  readonly amount: number;
  readonly ref: string;
  readonly done: (result: PurchaseResult) => void;
}>('economy.fuelPurchaseRequested');

/**
 * A bus is fined for a traffic offense (M11). The bus pays (its crew shares the cost at night),
 * even when it earned nothing yet.
 */
export const fineCharged = defineEvent<{
  /** The world room the bus is in (each room's economy feature answers its own). */
  readonly roomId: string;
  readonly bus: AccountId;
  /** Positive. Unit: whole ariary. */
  readonly amount: number;
  readonly ref: string;
}>('economy.fineCharged');

/** One crew member's share of a bus's day, settled at night. Amounts in whole ariary. */
export const daySettled = defineEvent<{
  readonly account: AccountId;
  readonly bus: AccountId;
  readonly day: number;
  /** Fuel the bus bought that day. */
  readonly fuel: number;
  /** Traffic fines of that day. */
  readonly fines: number;
  readonly versement: number;
  /** This member's share of what was left (negative for a losing day). */
  readonly share: number;
  /** This member's balance after it. */
  readonly balance: number;
}>('economy.daySettled');

// Client

/** What the local player sees of their money. Amounts in whole ariary. */
export interface WalletView {
  /** The player's own money. */
  readonly balance: number;
  /** Today so far, for the bus they're in (shared by its crew at night). */
  readonly earnedToday: number;
  readonly faresToday: number;
  /** Unit: meters (to the nearest 100). */
  readonly metersToday: number;
  /** The latest night settlement, if any: what the bus paid, and the player's share. */
  readonly lastSettlement?: {
    readonly day: number;
    readonly fuel: number;
    readonly fines: number;
    readonly versement: number;
    readonly share: number;
  };
}

/** The game clock changed (once per game minute) while in a room. */
export const gameClockChanged = defineEvent<ClockReading>('economy.gameClockChanged');

/** The local player's wallet changed while in a room. */
export const walletChanged = defineEvent<WalletView>('economy.walletChanged');
