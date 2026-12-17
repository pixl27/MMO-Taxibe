// The parts shop on the server: the place, the rules and the money are checked, a payment is
// taken once, and the vehicle is tuned with what is fitted. Garage visits are checked and synced.
// Each van's condition wears with driving, retunes it and is reset by the garage.
import { readFileSync } from 'node:fs';
import {
  CONDITION_STATE_FIELD,
  createEventBus,
  createLogger,
  createRng,
  fuelPurchaseRequested,
  busAccount,
  PARTS_STATE_FIELD,
  partPrice,
  playerAccount,
  PlayerState,
  purchaseRequested,
  readParts,
  UPKEEP_MESSAGES,
  vehicleTuned,
  type CarSetup,
  type ConditionState,
  type UpkeepConfig,
  type PartsState,
  type VehicleSpec,
} from '@taxibe/shared';
import { loadModuleData } from '@taxibe/shared/node';
import { MapSchema } from '@colyseus/schema';
import { describe, expect, it } from 'vitest';
import { createEconomy, createMemoryLedger } from '../economy/index.ts';
import { createUpkeepFeature } from './world-feature.ts';

const logger = createLogger({ scope: 'test', level: 'error', sink: () => {} });
const carSetup = (await loadModuleData('upkeep')).get('van') as CarSetup;
const van = (await loadModuleData('vehicles')).get('van') as VehicleSpec;
const price = (id: string, level = 1): number => partPrice(carSetup, id, level)!;
const rabe = playerAccount('Rabe');
const { condition } = JSON.parse(
  readFileSync(new URL('../../../shared/config/client/upkeep.json', import.meta.url), 'utf8'),
) as UpkeepConfig;

async function setup(money: number) {
  const events = createEventBus();
  const ledger = createMemoryLedger();
  const economy = createEconomy({
    config: {
      versementAriary: 0,
      maxCountedSpeedMetersPerSecond: 60,
    },
    ledger,
    events,
    logger,
  });
  // Money comes the real way: a day's share
  economy.addCrew('bus:a', rabe);
  if (money > 0) await economy.earnFare('bus:a', money, 'fares');
  await economy.settle(1);
  events.on(purchaseRequested, ({ account, amount, ref, done }) => {
    void economy.spend(account, amount, ref).then((paid) => done(paid ? 'paid' : 'noMoney'));
  });
  events.on(fuelPurchaseRequested, ({ bus, amount, ref, done }) => {
    void economy.buyFuel(bus, amount, ref).then(() => done('paid'));
  });

  const player = new PlayerState();
  player.name = 'Rabe';
  const refused: unknown[] = [];
  const tuned: VehicleSpec[] = [];
  events.on(vehicleTuned, ({ spec }) => tuned.push(spec));
  const synced = new MapSchema<PartsState>();
  const conditions = new MapSchema<ConditionState>();
  const feature = createUpkeepFeature({
    events,
    setup: carSetup,
    vehicle: van,
    garage: { door: [0, 0], radius: 5 },
    condition,
    station: { door: [100, 0], radius: 5, stopSpeedKmh: 3 },
  }).create({
    roomId: 'room',
    state: { [PARTS_STATE_FIELD]: synced, [CONDITION_STATE_FIELD]: conditions },
    players: new Map([['a', player]]),
    rng: createRng('test'),
    logger,
    send: (_sessionId, _type, payload) => refused.push((payload as { reason: string }).reason),
  });
  const send = async (payload: unknown): Promise<void> => {
    feature.messages![UPKEEP_MESSAGES.part]!('a', payload);
    await economy.idle();
    await Promise.resolve();
    feature.step!(1 / 30);
  };
  feature.step!(1 / 30);
  return {
    player,
    refused,
    tuned,
    send,
    ledger,
    feature,
    economy,
    parts: () => readParts(synced.get('a')!),
    synced: () => synced.get('a')!,
    condition: () => conditions.get('a')!,
  };
}

describe('parts shop on the server', () => {
  it('takes the price, fits the part and tunes the vehicle', async () => {
    const s = await setup(50_000);
    await s.send({ action: 'buy', partId: 'intake', level: 1 });
    expect(s.refused).toEqual([]);
    expect(s.parts()).toEqual({ owned: { intake: 1 }, fitted: ['intake'] });
    expect(await s.ledger.balance(rabe)).toBe(50_000 - price('intake'));
    expect((await s.ledger.entries(rabe)).at(-1)).toMatchObject({
      kind: 'purchase',
      amount: -price('intake'),
      ref: 'part van/intake:1',
    });
    expect(s.tuned.at(-1)!.performance.engineForce).toBeGreaterThan(van.performance.engineForce);
    // Taking it off and putting it back is free
    await s.send({ action: 'remove', partId: 'intake' });
    expect(s.tuned.at(-1)).toEqual(van);
    await s.send({ action: 'fit', partId: 'intake' });
    expect(s.parts().fitted).toEqual(['intake']);
    expect(await s.ledger.balance(rabe)).toBe(50_000 - price('intake'));
  });

  it('sells levels in order, each at its own price', async () => {
    const s = await setup(200_000);
    await s.send({ action: 'buy', partId: 'intake', level: 2 });
    expect(s.refused).toEqual(['locked']);
    await s.send({ action: 'buy', partId: 'intake', level: 1 });
    const first = s.tuned.at(-1)!.performance.engineForce;
    await s.send({ action: 'buy', partId: 'intake', level: 2 });
    expect(s.parts()).toEqual({ owned: { intake: 2 }, fitted: ['intake'] });
    expect(s.tuned.at(-1)!.performance.engineForce).toBeGreaterThan(first);
    expect(await s.ledger.balance(rabe)).toBe(200_000 - price('intake') - price('intake', 2));
  });

  it('gives nothing without the money', async () => {
    const s = await setup(price('intake') - 1);
    await s.send({ action: 'buy', partId: 'intake', level: 1 });
    expect(s.refused).toEqual(['noMoney']);
    expect(s.parts().owned).toEqual({});
    expect(await s.ledger.balance(rabe)).toBe(price('intake') - 1);
  });

  it('takes one payment for a double click', async () => {
    const s = await setup(100_000);
    const buy = { action: 'buy', partId: 'intake', level: 1 };
    s.feature.messages![UPKEEP_MESSAGES.part]!('a', buy);
    await s.send(buy);
    expect(s.refused).toEqual(['busy']);
    expect(await s.ledger.balance(rabe)).toBe(100_000 - price('intake'));
  });

  it('refuses away from the garage, locked parts, and ignores garbage and riders', async () => {
    const s = await setup(1_000_000);
    await s.send({ action: 'buy', partId: 'turbo', level: 1 });
    s.player.x = 20;
    await s.send({ action: 'buy', partId: 'intake', level: 1 });
    expect(s.refused).toEqual(['locked', 'notAtGarage']);
    s.player.x = 0;
    await s.send({ action: 'buy' });
    await s.send({ action: 'buy', partId: 'intake' });
    await s.send('intake');
    s.player.hasVehicle = false;
    await s.send({ action: 'buy', partId: 'intake', level: 1 });
    expect(s.refused).toHaveLength(2);
    expect(s.parts().owned).toEqual({});
    expect(await s.ledger.balance(rabe)).toBe(1_000_000);
  });
});

describe('garage visits on the server', () => {
  const visit = (s: Awaited<ReturnType<typeof setup>>, payload: unknown): boolean => {
    s.feature.messages![UPKEEP_MESSAGES.garage]!('a', payload);
    s.feature.step!(1 / 30);
    return s.synced().inGarage;
  };

  it('syncs a driver going in at the door and coming out', async () => {
    const s = await setup(0);
    expect(s.synced().inGarage).toBe(false);
    expect(visit(s, { inside: true })).toBe(true);
    expect(visit(s, { inside: false })).toBe(false);
  });

  it('refuses away from the door, garbage and riders', async () => {
    const s = await setup(0);
    s.player.x = 20;
    expect(visit(s, { inside: true })).toBe(false);
    s.player.x = 0;
    expect(visit(s, { inside: 'yes' })).toBe(false);
    expect(visit(s, null)).toBe(false);
    s.player.hasVehicle = false;
    expect(visit(s, { inside: true })).toBe(false);
  });

  it('takes a driver out who dropped or drove away', async () => {
    const s = await setup(0);
    visit(s, { inside: true });
    s.player.connected = false;
    s.feature.step!(1 / 30);
    expect(s.synced().inGarage).toBe(false);
    s.player.connected = true;
    visit(s, { inside: true });
    s.player.z = 30;
    s.feature.step!(1 / 30);
    expect(s.synced().inGarage).toBe(false);
  });
});

const drive = new Map([['a', { throttle: 1, steer: 0, handbrake: false, reset: false }]]);

describe('van condition on the server', () => {
  it('burns fuel and wears tyres while driving, then retunes the van', async () => {
    const s = await setup(0);
    s.player.z = 40; // away from the garage door
    s.player.vz = 20;
    s.feature.adjustCommands!(
      new Map([['a', { throttle: 1, steer: 0, handbrake: false, reset: false }]]),
    );
    const before = s.tuned.length;
    for (let i = 0; i < 30 * 1800; i++) s.feature.step!(1 / 30);
    expect(s.condition().fuelPercent).toBe(0);
    expect(s.condition().tyreWearPercent).toBeGreaterThan(0);
    expect(s.condition().engineForce).toBe(Math.round(condition.fuel.emptyPower * 100));
    expect(s.tuned.length).toBeGreaterThan(before);
    expect(s.tuned.at(-1)!.performance.engineForce).toBeLessThan(van.performance.engineForce);
  });

  it('fills up at the station, paid by the bus, and only there', async () => {
    const s = await setup(0);
    s.player.z = 40;
    s.player.vz = 20;
    s.feature.adjustCommands!(drive);
    for (let i = 0; i < 30 * 60; i++) s.feature.step!(1 / 30);
    const fuel = s.condition().fuelPercent;
    expect(fuel).toBeLessThan(100);
    s.feature.messages![UPKEEP_MESSAGES.refuel]!('a', {});
    expect(s.refused).toEqual(['notAtStation']);
    s.player.x = 100;
    s.player.z = 0;
    s.player.vz = 0;
    s.feature.messages![UPKEEP_MESSAGES.refuel]!('a', {});
    await s.economy.idle();
    s.feature.step!(1 / 30);
    expect(s.condition().fuelPercent).toBe(100);
    const rows = await s.ledger.entries(busAccount('a'));
    expect(rows.at(-1)).toMatchObject({ kind: 'fuel' });
    expect(rows.at(-1)!.amount).toBeLessThan(0);
  });

  it("repairs in the garage for the player's money, never for free", async () => {
    const s = await setup(50_000);
    s.player.z = 40;
    s.player.vz = 20;
    s.feature.adjustCommands!(drive);
    for (let i = 0; i < 30 * 600; i++) s.feature.step!(1 / 30);
    const worn = s.condition().tyreWearPercent;
    expect(worn).toBeGreaterThan(0);
    s.feature.messages![UPKEEP_MESSAGES.repair]!('a', { kind: 'tyres' });
    expect(s.refused).toEqual(['notInGarage']);
    s.player.z = 0;
    s.player.vz = 0;
    s.feature.messages![UPKEEP_MESSAGES.garage]!('a', { inside: true });
    s.feature.step!(1 / 30);
    expect(s.condition().tyreWearPercent).toBe(worn); // the garage alone repairs nothing
    s.feature.messages![UPKEEP_MESSAGES.repair]!('a', { kind: 'tyres' });
    s.feature.messages![UPKEEP_MESSAGES.repair]!('a', { kind: 'nope' });
    await s.economy.idle();
    await Promise.resolve();
    s.feature.step!(1 / 30);
    expect(s.condition().tyreWearPercent).toBe(0);
    expect(s.economy.player(rabe)!.balance).toBeLessThan(50_000);
  });
});
