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
  busAccount,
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
import crewModule from '../crew/module.ts';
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
  maxCountedSpeedMetersPerSecond: 60,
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
  const bus = busAccount('b1');
  const rabe = playerAccount('Rabe');
  const koto = playerAccount('Koto');

  it('writes fares to the bus and counts its day', async () => {
    const { events, ledger, economy } = setup();
    const added: number[] = [];
    events.on(ledgerEntryAdded, (e) => added.push(e.amount));
    await Promise.all([economy.earnFare(bus, 600, 'p1'), economy.earnFare(bus, 600, 'p2')]);
    expect(added).toEqual([600, 600]);
    expect(economy.bus(bus)).toMatchObject({ earnedToday: 1200, faresToday: 2 });
    expect(await ledger.balance(bus)).toBe(1200);
  });

  it('takes a refunded fare back out of the bus and its day', async () => {
    const { ledger, economy } = setup();
    await economy.earnFare(bus, 600, 'p1');
    await economy.earnFare(bus, 600, 'p2');
    await economy.refundFare(bus, 600, 'p1');
    expect(economy.bus(bus)).toMatchObject({ earnedToday: 600, faresToday: 1 });
    expect(await ledger.balance(bus)).toBe(600);
    const rows = await ledger.entries(bus);
    expect(rows.at(-1)).toMatchObject({ kind: 'refund', amount: -600, ref: 'p1' });
  });

  it('charges the bus at night and shares the rest equally with its crew', async () => {
    const { events, ledger, economy } = setup();
    const settled: unknown[] = [];
    events.on(daySettled, (e) => settled.push(e));
    economy.addCrew(bus, rabe);
    economy.addCrew(bus, koto);
    for (let k = 0; k < 30; k++) await economy.earnFare(bus, 600, `p${k}`);
    economy.addDistance(bus, 10_000);
    await economy.buyFuel(bus, 5_000, 'pump');

    await economy.settle(1);
    // 18,000 earned - 5,000 fuel - 10,000 versement = 3,000, 1,500 each
    expect(settled).toEqual([
      {
        account: rabe,
        bus,
        day: 1,
        fuel: 5_000,
        fines: 0,
        versement: 10_000,
        share: 1_500,
        balance: 1_500,
      },
      {
        account: koto,
        bus,
        day: 1,
        fuel: 5_000,
        fines: 0,
        versement: 10_000,
        share: 1_500,
        balance: 1_500,
      },
    ]);
    expect(await ledger.balance(bus)).toBe(0);
    expect(await ledger.balance(rabe)).toBe(1_500);
    const versement = (await ledger.entries(bus)).find((e) => e.kind === 'versement');
    expect(versement).toMatchObject({ counterparty: NPC_BUS_OWNER, day: 1 });
    expect((await ledger.entries(koto))[0]).toMatchObject({ kind: 'crewShare', counterparty: bus });

    economy.startDay(2);
    expect(economy.day).toBe(2);
    expect(economy.bus(bus)).toBeUndefined();
    expect(economy.player(rabe)).toMatchObject({
      balance: 1_500,
      lastSettlement: { day: 1, fuel: 5_000, fines: 0, versement: 10_000, share: 1_500 },
    });
    // Nothing to settle for a crew that neither earned nor drove
    economy.addCrew(bus, rabe);
    await economy.settle(2);
    expect(settled).toHaveLength(2);
  });

  it('spends only what a player has, even for two purchases at once', async () => {
    const { ledger, economy } = setup();
    economy.addCrew(bus, rabe);
    for (let k = 0; k < 30; k++) await economy.earnFare(bus, 600, `p${k}`);
    await economy.settle(1); // 18,000 - 10,000 versement = 8,000
    const paid = await Promise.all([
      economy.spend(rabe, 5_000, 'first'),
      economy.spend(rabe, 5_000, 'second'),
    ]);
    expect(paid).toEqual([true, false]);
    expect(await ledger.balance(rabe)).toBe(3_000);
    expect(economy.player(rabe)?.balance).toBe(3_000);
    expect((await ledger.entries(rabe)).at(-1)).toMatchObject({ kind: 'purchase', ref: 'first' });
    await expect(economy.spend(rabe, -5, 'negative')).rejects.toThrow(/above 0/);
    expect(await economy.spend(rabe, 3_000, 'after an error')).toBe(true);
  });

  it('shares a losing day too, and charges no versement without fares (exactly 0, not -0)', async () => {
    const { events, economy } = setup();
    const settled: { share: number; versement: number }[] = [];
    events.on(daySettled, (e) => settled.push(e));
    economy.addCrew(bus, rabe);
    economy.addDistance(bus, 2_000);
    await economy.buyFuel(bus, 1_000, 'pump');
    await economy.settle(1);
    expect(settled).toEqual([
      expect.objectContaining({ fuel: 1_000, versement: 0, share: -1_000 }),
    ]);
    expect(Object.is(settled[0]!.versement, 0)).toBe(true);
    expect(economy.player(rabe)?.balance).toBe(-1_000);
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
    "a solo driver's bus collects fares on boarding, syncs the wallet, and settles at night",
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
          crewModule,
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
      // Fares go to the bus; the player's own money comes with the night's share
      expect(wallet.earnedToday).toBe(wallet.faresToday * 600);
      expect(wallet.balance).toBe(0);
      await waitFor(() => [...(room.state.passengers?.values() ?? [])].some((p) => p.paid));
      expect(room.state.clock?.worldSeconds).toBeLessThan(5);

      // Night: waiting passengers go home and the day is settled (no driving, so no fuel)
      skipped = SERVICE_MS;
      await waitFor(() => phases.includes('1:night'));
      await waitFor(() => room.state.wallets?.get(room.sessionId)?.settledDay === 1);
      const settled = room.state.wallets!.get(room.sessionId)!;
      expect(settled.settledVersement).toBe(versement);
      expect(settled.settledFuel).toBe(0);
      expect(settled.settledShare).toBe(settled.faresToday * 600 - versement);
      expect(settled.balance).toBe(settled.settledShare);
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
    const bus = busAccount('b1');
    economy.addCrew(bus, playerAccount('Rabe'));
    for (let k = 0; k < 30; k++) void economy.earnFare(bus, 600, `p${k}`);
    economy.addDistance(bus, 10_000);
    void economy.settle(1);
    economy.startDay(2);
    void economy.earnFare(bus, 600, 'next');
    await economy.idle();
    const kinds = (await ledger.entries(bus)).map((e) => `${e.day}:${e.kind}`).slice(29);
    expect(kinds).toEqual(['1:fare', '1:versement', '1:crewShare', '2:fare']);
  });
});
