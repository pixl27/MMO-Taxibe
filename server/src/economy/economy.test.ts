// The economy alone (ledger, fares, settlement), then on the real server with networking,
// passengers and the day cycle, a real SDK client and a fast-forwarded clock: passengers pay the
// line fare on boarding, the wallet syncs, and night settles the day.
import { Client, type Room } from '@colyseus/sdk';
import {
  configId,
  createConfigReader,
  createEventBus,
  createLogger,
  dayPhaseChanged,
  daySettled,
  economyConfig,
  ledgerEntryAdded,
  NPC_BUS_OWNER,
  passengersConfig,
  playerAccount,
  WORLD_ROOM,
  type EconomyConfig,
  type PassengersConfig,
  type PassengerState,
  type WalletState,
} from '@taxibe/shared';
import { loadConfig } from '@taxibe/shared/node';
import { afterEach, describe, expect, it } from 'vitest';
import { startServer, type RunningServer } from '../core/index.ts';
import { createNetworkingModule } from '../networking/index.ts';
import passengersModule from '../passengers/module.ts';
import { createTimeModule } from '../time/index.ts';
import { createEconomy } from './economy.ts';
import { createMemoryLedger } from './memory-ledger.ts';
import { createEconomyModule } from './module.ts';

const quietLogger = createLogger({ scope: 'test', level: 'error', sink: () => {} });
const TEST_TIMEOUT_MS = 20_000;
const SERVICE_MS = 50 * 60 * 1000;
const config: EconomyConfig = {
  versementAriary: 10_000,
  fuel: { pricePerLiterAriary: 5_000, litersPer100Km: 10 },
  maxCountedSpeedMetersPerSecond: 60,
  standInFareCollection: true,
};

function waitFor(check: () => boolean, timeoutMs = 10_000): Promise<void> {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const poll = () => {
      if (check()) resolve();
      else if (Date.now() - started > timeoutMs) reject(new Error('timed out'));
      else setTimeout(poll, 20);
    };
    poll();
  });
}

describe('memory ledger', () => {
  it('appends numbered, frozen entries and sums balances from them', async () => {
    const ledger = createMemoryLedger(() => 42);
    const rabe = playerAccount('Rabe');
    const first = await ledger.append({ account: rabe, amount: 600, kind: 'fare', day: 1 });
    await ledger.append({ account: rabe, amount: -200, kind: 'fuel', day: 1 });
    expect(first).toMatchObject({ seq: 1, at: 42 });
    expect(Object.isFrozen(first)).toBe(true);
    expect(await ledger.balance(rabe)).toBe(400);
    expect((await ledger.entries(rabe)).map((e) => e.seq)).toEqual([1, 2]);
    expect(await ledger.balance(playerAccount('Nobody'))).toBe(0);
  });

  it('refuses invalid entries and keeps nothing of them', async () => {
    const ledger = createMemoryLedger();
    const rabe = playerAccount('Rabe');
    await expect(
      ledger.append({ account: rabe, amount: 0.5, kind: 'fare', day: 1 }),
    ).rejects.toThrow(/whole/);
    expect(await ledger.entries(rabe)).toEqual([]);
  });
});

describe('economy', () => {
  function setup() {
    const events = createEventBus();
    const ledger = createMemoryLedger();
    const economy = createEconomy({ config, ledger, events, logger: quietLogger });
    return { events, ledger, economy };
  }

  it('writes fares to the ledger and keeps the balance in step', async () => {
    const { events, ledger, economy } = setup();
    const added: number[] = [];
    events.on(ledgerEntryAdded, (e) => added.push(e.amount));
    const rabe = playerAccount('Rabe');
    await Promise.all([economy.earnFare(rabe, 600, 'p1'), economy.earnFare(rabe, 600, 'p2')]);
    expect(added).toEqual([600, 600]);
    expect(economy.account(rabe)).toMatchObject({
      balance: 1200,
      earnedToday: 1200,
      faresToday: 2,
    });
    expect(await ledger.balance(rabe)).toBe(1200);
  });

  it('settles each worker at night, and starts the next day from 0', async () => {
    const { events, ledger, economy } = setup();
    const settled: unknown[] = [];
    events.on(daySettled, (e) => settled.push(e));
    const rabe = playerAccount('Rabe');
    const koto = playerAccount('Koto');
    await economy.earnFare(rabe, 600, 'p1');
    economy.addDistance(rabe, 10_000);
    economy.addDistance(koto, 2_000); // drove, earned nothing: fuel only

    await economy.settle(1);
    expect(settled).toHaveLength(2);
    expect(settled).toContainEqual({
      account: rabe,
      day: 1,
      fuel: 5_000,
      versement: 10_000,
      balance: 600 - 15_000,
    });
    // Exactly 0, not -0
    expect(settled).toContainEqual({
      account: koto,
      day: 1,
      fuel: 1_000,
      versement: 0,
      balance: -1_000,
    });
    expect(await ledger.balance(rabe)).toBe(-14_400);
    const versement = (await ledger.entries(rabe)).find((e) => e.kind === 'versement');
    expect(versement).toMatchObject({ counterparty: NPC_BUS_OWNER, day: 1 });

    economy.startDay(2);
    expect(economy.day).toBe(2);
    expect(economy.account(rabe)).toMatchObject({
      balance: -14_400,
      earnedToday: 0,
      faresToday: 0,
      metersToday: 0,
      lastSettlement: { day: 1, fuel: 5_000, versement: 10_000 },
    });
    // Nothing more to settle for an idle day
    await economy.settle(2);
    expect(settled).toHaveLength(2);
  });
});

interface WorldState {
  passengers?: Map<string, PassengerState>;
  wallets?: Map<string, WalletState>;
  clock?: { worldSeconds: number };
}

let running: RunningServer | undefined;
const rooms: Room<unknown, WorldState>[] = [];

afterEach(async () => {
  for (const room of rooms.splice(0)) await room.leave(true).catch(() => undefined);
  await running?.stop();
  running = undefined;
});

describe('economy server', () => {
  it(
    'collects fares on boarding, syncs the wallet, and settles the day at night',
    async () => {
      const values = await loadConfig();
      const key = configId(passengersConfig.side, passengersConfig.domain);
      const current = values.get(key) as PassengersConfig;
      // Line 0-mena: its first stop is the world origin, where players spawn; everyone waits at stops
      values.set(key, {
        ...current,
        npcs: {
          ...current.npcs,
          spawnEverySeconds: 0.2,
          atStopShare: 1,
          standInBus: { ...current.npcs.standInBus, variantId: '0-mena', testCityRoute: false },
        },
      });
      const versement = (
        values.get(configId(economyConfig.side, economyConfig.domain)) as EconomyConfig
      ).versementAriary;

      // A clock we can fast-forward
      let skipped = 0;
      const now = () => Date.now() + skipped;
      const phases: string[] = [];
      let port = 0;
      running = await startServer({
        modules: [
          createNetworkingModule({ port: 0, onListening: (p) => (port = p) }),
          passengersModule,
          createEconomyModule(),
          createTimeModule({ now }),
          {
            id: 'recorder',
            init(ctx) {
              ctx.events.on(dayPhaseChanged, (e) => phases.push(`${e.day}:${e.phase}`));
            },
          },
        ],
        env: { LOG_LEVEL: 'error' },
        config: createConfigReader(values),
        logger: quietLogger,
        handleSignals: false,
      });
      const client = new Client({ hostname: 'localhost', port, secure: false });
      const room = await client.joinOrCreate<WorldState>(WORLD_ROOM, { name: 'Rabe' });
      rooms.push(room);

      // Day 1 service: passengers board the standing player and pay the line fare (600 Ar)
      expect(phases).toEqual(['1:service']);
      await waitFor(() => (room.state.wallets?.get(room.sessionId)?.faresToday ?? 0) > 0);
      const wallet = room.state.wallets!.get(room.sessionId)!;
      expect(wallet.balance).toBe(wallet.faresToday * 600);
      await waitFor(() => [...(room.state.passengers?.values() ?? [])].some((p) => p.paid));
      expect(room.state.clock?.worldSeconds).toBeLessThan(5);

      // Night: waiting passengers go home and the day is settled (no driving, so no fuel)
      skipped = SERVICE_MS;
      await waitFor(() => phases.includes('1:night'));
      await waitFor(() => room.state.wallets?.get(room.sessionId)?.settledDay === 1);
      const settled = room.state.wallets!.get(room.sessionId)!;
      expect(settled.settledVersement).toBe(versement);
      expect(settled.settledFuel).toBe(0);
      expect(settled.balance).toBe(settled.faresToday * 600 - versement);
      await waitFor(() =>
        [...(room.state.passengers?.values() ?? [])].every((p) => p.busId === room.sessionId),
      );
      expect(room.state.clock?.worldSeconds).toBeGreaterThanOrEqual(SERVICE_MS / 1000);
    },
    TEST_TIMEOUT_MS,
  );
});

describe('economy ledger order', () => {
  it("keeps a night's rows together, before fares earned after it", async () => {
    const events = createEventBus();
    const ledger = createMemoryLedger();
    const economy = createEconomy({ config, ledger, events, logger: quietLogger });
    const rabe = playerAccount('Rabe');
    void economy.earnFare(rabe, 600, 'p1');
    economy.addDistance(rabe, 10_000);
    void economy.settle(1);
    economy.startDay(2);
    void economy.earnFare(rabe, 600, 'p2');
    await economy.idle();
    expect((await ledger.entries(rabe)).map((e) => `${e.day}:${e.kind}`)).toEqual([
      '1:fare',
      '1:fuel',
      '1:versement',
      '2:fare',
    ]);
  });
});
