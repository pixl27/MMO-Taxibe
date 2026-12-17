// Public interface of the economy and day cycle (M9), shared part. Client-safe.
export { daySeconds, readClock, type ClockReading, type DayPhase } from './clock.ts';
export { economyConfig, timeConfig, type EconomyConfig, type TimeConfig } from './config.ts';
export {
  dayPhaseChanged,
  daySettled,
  fineCharged,
  gameClockChanged,
  ledgerEntryAdded,
  fuelPurchaseRequested,
  purchaseRequested,
  walletChanged,
  type PurchaseResult,
  type WalletView,
} from './events.ts';
export {
  invalidEntryReason,
  LEDGER_KINDS,
  NPC_BUS_OWNER,
  busAccount,
  playerAccount,
  sumBalance,
  type AccountId,
  type LedgerEntry,
  type LedgerEntryInput,
  type LedgerKind,
  type LedgerStore,
} from './ledger.ts';
export { settleDay, splitShares, type CrewShare, type DayActivity } from './settlement.ts';
export { CLOCK_STATE_FIELD, ClockState, WALLETS_STATE_FIELD, WalletState } from './state.ts';
