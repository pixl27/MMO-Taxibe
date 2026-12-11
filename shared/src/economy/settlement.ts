// The night settlement of one crew member's day (M9, design notes 1.5): fuel for the distance
// driven, and the versement to the bus owner if they worked that day. Pure.
import type { EconomyConfig } from './config.schema.ts';
import { NPC_BUS_OWNER, type AccountId, type LedgerEntryInput } from './ledger.ts';

const METERS_PER_100_KM = 100_000;

export interface DayActivity {
  readonly account: AccountId;
  readonly day: number;
  readonly metersDriven: number;
  /** Fares earned that day; working at least one makes the versement due. */
  readonly fares: number;
}

/** Fuel cost of a distance, in whole ariary (rounded to the nearest). */
export function fuelCost(meters: number, fuel: EconomyConfig['fuel']): number {
  const liters = (Math.max(0, meters) / METERS_PER_100_KM) * fuel.litersPer100Km;
  return Math.round(liters * fuel.pricePerLiterAriary);
}

/** The ledger entries that settle a day (none for a day without driving or work). */
export function settleDay(activity: DayActivity, config: EconomyConfig): LedgerEntryInput[] {
  const entries: LedgerEntryInput[] = [];
  const fuel = fuelCost(activity.metersDriven, config.fuel);
  if (fuel > 0) {
    entries.push({ account: activity.account, amount: -fuel, kind: 'fuel', day: activity.day });
  }
  if (activity.fares > 0 && config.versementAriary > 0) {
    entries.push({
      account: activity.account,
      amount: -config.versementAriary,
      kind: 'versement',
      counterparty: NPC_BUS_OWNER,
      day: activity.day,
    });
  }
  return entries;
}
