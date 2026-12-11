// Public interface of the economy and day cycle (M9), client part. Other modules listen to
// gameClockChanged and walletChanged from @taxibe/shared; nothing else is exported.
export {
  createSyncedEconomy,
  type SyncedEconomy,
  type SyncedEconomyOptions,
} from './organisms/synced-economy.ts';
