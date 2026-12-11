// The night settlement of one bus's day (M9, design notes 1.5 and 1.20): fuel for the distance
// driven, the versement to the bus owner if it worked that day, then what's left shared equally
// by its crew. Pure.
import type { EconomyConfig } from './config.schema.ts';
import { NPC_BUS_OWNER, type AccountId, type LedgerEntryInput } from './ledger.ts';

const METERS_PER_100_KM = 100_000;

export interface DayActivity {
  readonly account: AccountId;
  readonly day: number;
  readonly metersDriven: number;
  /** The bus's account. Fares earned that day; at least one makes the versement due. */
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

export interface CrewShare {
  readonly account: AccountId;
  /** Whole ariary; negative when the day lost money (the crew shares the loss). */
  readonly amount: number;
}

/**
 * Splits a bus's result equally between its crew (in the order given: the driver first). Whole
 * ariary: the remainder of the division goes to the first member. Members with 0 are left out.
 */
export function splitShares(total: number, members: readonly AccountId[]): CrewShare[] {
  if (members.length === 0 || total === 0) return [];
  const each = Math.trunc(total / members.length);
  const remainder = total - each * members.length;
  return members
    .map((account, index) => ({ account, amount: each + (index === 0 ? remainder : 0) }))
    .filter((share) => share.amount !== 0);
}
