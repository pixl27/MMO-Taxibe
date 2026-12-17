// Money as a ledger (M9, design notes 1.17): every change is an entry in an append-only list, in
// whole ariary; a balance is the sum of an account's entries. Entries are never edited or
// deleted, only corrected by new ones. This file holds the rules; stores (memory now, PostgreSQL
// with accounts in M15) implement LedgerStore on the server.

/** What a money change is for. New kinds (bribe, repair) come with their modules. */
export const LEDGER_KINDS = [
  'fare',
  'refund',
  'fuel',
  'fine',
  'versement',
  'crewShare',
  'purchase',
] as const;
export type LedgerKind = (typeof LEDGER_KINDS)[number];

/**
 * Who owns the money. MVP: players by test name (`player:<name>`), until accounts (M15), and
 * buses (`bus:<id>`): a bus earns the fares and pays fuel, fines and versement, and each night its
 * result is shared out to its crew (design notes 1.20), so it ends every day at 0.
 */
export type AccountId = string;

/** The NPC owner every MVP crew rents its bus from: versements go to them. */
export const NPC_BUS_OWNER: AccountId = 'npc:bus-owner';

export function playerAccount(name: string): AccountId {
  return `player:${name}`;
}

export function busAccount(busId: string): AccountId {
  return `bus:${busId}`;
}

export interface LedgerEntryInput {
  readonly account: AccountId;
  /** Whole ariary: positive = money in, negative = money out. Never 0. */
  readonly amount: number;
  readonly kind: LedgerKind;
  /** The other side (e.g. the bus owner for a versement), if any. */
  readonly counterparty?: AccountId;
  /** Game day the entry belongs to. */
  readonly day: number;
  /** What caused it, for audits (e.g. a passenger id). */
  readonly ref?: string;
}

export interface LedgerEntry extends LedgerEntryInput {
  /** Order in the ledger, from 1. */
  readonly seq: number;
  /** Server time it was written. Unit: milliseconds since the epoch. */
  readonly at: number;
}

/** Why an entry would be refused, or undefined if it's valid. */
export function invalidEntryReason(input: LedgerEntryInput): string | undefined {
  if (!Number.isSafeInteger(input.amount)) return 'amount must be a whole number of ariary';
  if (input.amount === 0) return 'amount must not be 0';
  if (!(LEDGER_KINDS as readonly string[]).includes(input.kind))
    return `unknown kind "${input.kind}"`;
  if (input.account === '') return 'account is empty';
  if (!Number.isSafeInteger(input.day) || input.day < 1) return 'day must be 1 or more';
  return undefined;
}

/** A balance from entries (the only way balances are computed). */
export function sumBalance(entries: readonly Pick<LedgerEntry, 'amount'>[]): number {
  let total = 0;
  for (const entry of entries) total += entry.amount;
  return total;
}

/** Where entries are kept. Async, so a database store fits the same interface. */
export interface LedgerStore {
  /** Appends a valid entry; throws on an invalid one. */
  append(input: LedgerEntryInput): Promise<LedgerEntry>;
  /** An account's entries, oldest first. */
  entries(account: AccountId): Promise<readonly LedgerEntry[]>;
  balance(account: AccountId): Promise<number>;
}
