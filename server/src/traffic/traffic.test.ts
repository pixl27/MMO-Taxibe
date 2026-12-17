// The world room's traffic rules: an offense judged from the server's own motion fines the bus
// once, in the ledger, and tells the whole crew; a dropped driver is not judged.
import { readFileSync } from 'node:fs';
import { Client } from '@colyseus/sdk';
import {
  busAccount,
  configId,
  createConfigReader,
  createEventBus,
  createLogger,
  createRng,
  fineCharged,
  generateTrafficSigns,
  LIGHT_PHASE_STATE_FIELD,
  PlayerState,
  TRAFFIC_MESSAGES,
  trafficConfig,
  type TrafficConfig,
  type TrafficServerConfig,
  WORLD_ROOM,
} from '@taxibe/shared';
import { loadConfig } from '@taxibe/shared/node';
import { describe, expect, it, vi } from 'vitest';
import { startServer } from '../core/index.ts';
import { createEconomy, createEconomyModule, createMemoryLedger } from '../economy/index.ts';
import { createNetworkingModule } from '../networking/index.ts';
import trafficModule from './module.ts';
import { createTrafficFeature } from './world-feature.ts';

const read = (side: string): unknown =>
  JSON.parse(
    readFileSync(new URL(`../../../shared/config/${side}/traffic.json`, import.meta.url), 'utf8'),
  );
const config = read('client') as TrafficConfig;
const { fineAriary } = read('server') as TrafficServerConfig;
const logger = createLogger({ scope: 'test', level: 'error', sink: () => {} });
const DT = 0.05;

function setup() {
  const events = createEventBus();
  const ledger = createMemoryLedger();
  const economy = createEconomy({
    config: { versementAriary: 0, maxCountedSpeedMetersPerSecond: 60 },
    ledger,
    events,
    logger,
  });
  events.on(fineCharged, ({ bus, amount, ref }) => void economy.chargeFine(bus, amount, ref));
  const driver = new PlayerState();
  const receveur = new PlayerState();
  receveur.hasVehicle = false;
  receveur.ridesWith = 'a';
  const stranger = new PlayerState();
  const sent: [string, string, unknown][] = [];
  const state: Record<string, unknown> = {};
  const streets = { xs: [0, 600], zs: [0, 600], width: 12 };
  const room = createTrafficFeature({
    events,
    signs: generateTrafficSigns(streets, 'test', config),
    config,
    fines: fineAriary,
  }).create({
    roomId: 'r',
    state,
    players: new Map([
      ['a', driver],
      ['b', receveur],
      ['c', stranger],
    ]),
    rng: createRng('t'),
    logger,
    send: (...message) => sent.push(message),
  });
  /** Speeds along the first street for this long. */
  const speed = (seconds: number): void => {
    driver.z = 3;
    driver.vx = 25;
    for (let t = 0; t < seconds; t += DT) {
      driver.x += driver.vx * DT;
      room.step!(DT);
    }
  };
  return { driver, economy, ledger, sent, speed, state, room };
}

describe('traffic in the world room', () => {
  it('fines the bus once and tells its crew, nobody else', async () => {
    const t = setup();
    t.speed(config.offenses.speedingSeconds + 2);
    await t.economy.idle();
    const notice = { offense: 'speeding', fineAriary: fineAriary.speeding };
    expect(t.sent).toEqual([
      ['a', TRAFFIC_MESSAGES.fined, notice],
      ['b', TRAFFIC_MESSAGES.fined, notice],
    ]);
    const rows = await t.ledger.entries(busAccount('a'));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: 'fine', amount: -fineAriary.speeding });
  });

  it('takes the fine out of the crew shares at night', async () => {
    const t = setup();
    t.economy.addCrew(busAccount('a'), 'player:Rabe');
    await t.economy.earnFare(busAccount('a'), 10_000, 'p');
    t.speed(config.offenses.speedingSeconds + 2);
    await t.economy.settle(1);
    expect(t.economy.player('player:Rabe')).toMatchObject({
      balance: 10_000 - fineAriary.speeding,
      lastSettlement: { fines: fineAriary.speeding },
    });
    expect(await t.ledger.balance(busAccount('a'))).toBe(0);
  });

  it('does not judge a dropped driver', () => {
    const t = setup();
    t.driver.connected = false;
    t.speed(5);
    expect(t.sent).toEqual([]);
  });

  it('syncs the phase of the lights', () => {
    const t = setup();
    for (let s = 0; s <= config.lights.greenSeconds; s++) t.room.step!(1);
    expect(t.state[LIGHT_PHASE_STATE_FIELD]).toBe(1);
  });
});

it('a real client receives the phase of the lights', async () => {
  const values = await loadConfig();
  const quick = { ...config, lights: { ...config.lights, greenSeconds: 0.2 } };
  values.set(configId(trafficConfig.side, trafficConfig.domain), quick);
  let port = 0;
  const server = await startServer({
    modules: [
      createNetworkingModule({ port: 0, onListening: (p) => (port = p) }),
      createEconomyModule(),
      trafficModule,
    ],
    env: { LOG_LEVEL: 'error' },
    config: createConfigReader(values),
    logger,
    handleSignals: false,
  });
  try {
    const client = new Client({ hostname: 'localhost', port, secure: false });
    const room = await client.joinOrCreate<Record<string, unknown>>(WORLD_ROOM, { name: 'Rabe' });
    await vi.waitFor(() => expect(room.state[LIGHT_PHASE_STATE_FIELD]).toBe(1), 5_000);
    await room.leave();
  } finally {
    await server.stop();
  }
});
