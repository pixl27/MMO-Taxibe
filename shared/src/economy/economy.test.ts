import { describe, expect, it } from 'vitest';
import { readClock, daySeconds } from './clock.ts';
import type { EconomyConfig, TimeConfig } from './config.schema.ts';
import { invalidEntryReason, NPC_BUS_OWNER, playerAccount, sumBalance } from './ledger.ts';
import { fuelCost, settleDay, splitShares } from './settlement.ts';

const time: TimeConfig = {
  serviceMinutes: 50,
  nightMinutes: 10,
  serviceStartHour: 5,
  nightStartHour: 21,
};
const economy: EconomyConfig = {
  versementAriary: 10_000,
  fuel: { pricePerLiterAriary: 5_000, litersPer100Km: 10 },
  maxCountedSpeedMetersPerSecond: 60,
};
const MINUTE = 60;

describe('game clock', () => {
  it('lasts one real hour: 50 minutes of service, then 10 of night', () => {
    expect(daySeconds(time)).toBe(3600);
    expect(readClock(0, time)).toEqual({
      day: 1,
      phase: 'service',
      hour: 5,
      minute: 0,
      phaseSecondsLeft: 3000,
    });
    expect(readClock(49 * MINUTE, time).phase).toBe('service');
    expect(readClock(50 * MINUTE, time)).toMatchObject({
      day: 1,
      phase: 'night',
      hour: 21,
      minute: 0,
    });
    expect(readClock(60 * MINUTE, time)).toMatchObject({
      day: 2,
      phase: 'service',
      hour: 5,
      minute: 0,
    });
  });

  it('runs 16 game hours of service and 8 of night at their own speeds', () => {
    // Halfway through service: 05:00 + 8 h; halfway through night: 21:00 + 4 h = 01:00
    expect(readClock(25 * MINUTE, time)).toMatchObject({ hour: 13, minute: 0 });
    expect(readClock(55 * MINUTE, time)).toMatchObject({
      hour: 1,
      minute: 0,
      phaseSecondsLeft: 300,
    });
  });

  it('never goes before day 1', () => {
    expect(readClock(-5, time)).toMatchObject({ day: 1, phase: 'service', hour: 5 });
  });
});

describe('ledger rules', () => {
  const entry = { account: playerAccount('Rabe'), amount: 600, kind: 'fare' as const, day: 1 };

  it('accepts whole, non-zero ariary amounts of a known kind', () => {
    expect(invalidEntryReason(entry)).toBeUndefined();
    expect(invalidEntryReason({ ...entry, amount: -600, kind: 'refund' })).toBeUndefined();
  });

  it('refuses fractions, zero, unknown kinds, empty accounts and day 0', () => {
    expect(invalidEntryReason({ ...entry, amount: 600.5 })).toMatch(/whole/);
    expect(invalidEntryReason({ ...entry, amount: 0 })).toMatch(/0/);
    expect(invalidEntryReason({ ...entry, amount: Number.NaN })).toMatch(/whole/);
    expect(invalidEntryReason({ ...entry, kind: 'gift' as never })).toMatch(/kind/);
    expect(invalidEntryReason({ ...entry, account: '' })).toMatch(/account/);
    expect(invalidEntryReason({ ...entry, day: 0 })).toMatch(/day/);
  });

  it('computes a balance as the sum of entries', () => {
    expect(sumBalance([{ amount: 600 }, { amount: 600 }, { amount: -1000 }])).toBe(200);
    expect(sumBalance([])).toBe(0);
  });
});

describe('night settlement', () => {
  const rabe = playerAccount('Rabe');

  it('charges fuel for the distance, in whole ariary', () => {
    // 10 km at 10 L/100 km = 1 L = 5 000 Ar
    expect(fuelCost(10_000, economy.fuel)).toBe(5_000);
    expect(fuelCost(333, economy.fuel)).toBe(167);
    expect(fuelCost(-50, economy.fuel)).toBe(0);
  });

  it('charges fuel and the versement to the bus owner after a day of work', () => {
    const entries = settleDay({ account: rabe, day: 3, metersDriven: 10_000, fares: 12 }, economy);
    expect(entries).toEqual([
      { account: rabe, amount: -5_000, kind: 'fuel', day: 3 },
      { account: rabe, amount: -10_000, kind: 'versement', counterparty: NPC_BUS_OWNER, day: 3 },
    ]);
    expect(entries.every((e) => invalidEntryReason(e) === undefined)).toBe(true);
  });

  it('asks no versement for a day without fares, and nothing for a day without driving', () => {
    expect(settleDay({ account: rabe, day: 1, metersDriven: 2_000, fares: 0 }, economy)).toEqual([
      { account: rabe, amount: -1_000, kind: 'fuel', day: 1 },
    ]);
    expect(settleDay({ account: rabe, day: 1, metersDriven: 0, fares: 0 }, economy)).toEqual([]);
  });
});

describe('crew shares', () => {
  const driver = playerAccount('Rabe');
  const receveur = playerAccount('Koto');

  it('splits a bus day equally, the odd ariary to the driver', () => {
    expect(splitShares(10_001, [driver, receveur])).toEqual([
      { account: driver, amount: 5_001 },
      { account: receveur, amount: 5_000 },
    ]);
    expect(splitShares(600, [driver])).toEqual([{ account: driver, amount: 600 }]);
  });

  it('shares a loss the same way, and leaves out zero shares', () => {
    expect(splitShares(-3, [driver, receveur])).toEqual([
      { account: driver, amount: -2 },
      { account: receveur, amount: -1 },
    ]);
    expect(splitShares(1, [driver, receveur])).toEqual([{ account: driver, amount: 1 }]);
    expect(splitShares(0, [driver])).toEqual([]);
    expect(splitShares(500, [])).toEqual([]);
  });
});
