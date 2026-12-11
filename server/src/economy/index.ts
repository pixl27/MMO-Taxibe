// Public interface of the economy (M9), server part. Other modules follow money through the
// events in @taxibe/shared (ledgerEntryAdded, daySettled).
export { createEconomy, type AccountDay, type Economy, type EconomyOptions } from './economy.ts';
export { createMemoryLedger } from './memory-ledger.ts';
export { createEconomyModule, type EconomyModuleOptions } from './module.ts';
export { createEconomyFeature, type EconomyFeatureDependencies } from './world-feature.ts';
