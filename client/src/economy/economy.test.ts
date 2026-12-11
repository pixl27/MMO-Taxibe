import {
  connectionStatusChanged,
  createEventBus,
  gameClockChanged,
  roomJoined,
  walletChanged,
  type ClockReading,
  type TimeConfig,
  type WalletView,
} from '@taxibe/shared';
import { describe, expect, it } from 'vitest';
import { createSyncedEconomy } from './organisms/synced-economy.ts';

const time: TimeConfig = {
  serviceMinutes: 50,
  nightMinutes: 10,
  serviceStartHour: 5,
  nightStartHour: 21,
};

function setup() {
  const events = createEventBus();
  let now = 0;
  const synced = createSyncedEconomy({ events, time, now: () => now });
  const clocks: ClockReading[] = [];
  const wallets: WalletView[] = [];
  events.on(gameClockChanged, (c) => clocks.push(c));
  events.on(walletChanged, (w) => wallets.push(w));
  const wallet = {
    balance: 0,
    earnedToday: 0,
    faresToday: 0,
    hectometersToday: 0,
    settledDay: 0,
    settledFuel: 0,
    settledVersement: 0,
  };
  const state = {
    clock: { worldSeconds: 0 },
    wallets: new Map([['me', wallet]]),
  };
  events.emit(roomJoined, { sessionId: 'me', state });
  return {
    events,
    synced,
    clocks,
    wallets,
    state,
    wallet,
    advance: (ms: number) => (now += ms),
  };
}

describe('synced economy', () => {
  it('reports the clock once per game minute, counting on between server updates', () => {
    const t = setup();
    t.synced.frame();
    t.synced.frame();
    expect(t.clocks).toHaveLength(1);
    expect(t.clocks[0]).toMatchObject({ day: 1, phase: 'service', hour: 5, minute: 0 });

    // A game minute of service is 50 * 60 / (16 * 60) = 3.125 real seconds
    t.state.clock.worldSeconds = 3;
    t.synced.frame(); // the update arrives
    expect(t.clocks).toHaveLength(1);
    t.advance(200); // 3.2 s
    t.synced.frame();
    expect(t.clocks.at(-1)).toMatchObject({ hour: 5, minute: 1 });
    expect(t.clocks).toHaveLength(2);

    // Without updates, it counts on at most one second past the last one
    t.advance(60_000);
    t.synced.frame();
    expect(t.clocks).toHaveLength(2);
  });

  it("reports only this player's wallet, and only when it changes", () => {
    const t = setup();
    t.synced.frame();
    expect(t.wallets).toEqual([{ balance: 0, earnedToday: 0, faresToday: 0, metersToday: 0 }]);
    t.synced.frame();
    expect(t.wallets).toHaveLength(1);

    Object.assign(t.wallet, {
      balance: 600,
      earnedToday: 600,
      faresToday: 1,
      hectometersToday: 12,
    });
    t.synced.frame();
    expect(t.wallets.at(-1)).toEqual({
      balance: 600,
      earnedToday: 600,
      faresToday: 1,
      metersToday: 1200,
    });

    Object.assign(t.wallet, {
      balance: -9400,
      settledDay: 1,
      settledFuel: 0,
      settledVersement: 10_000,
      settledShare: -9400,
    });
    t.synced.frame();
    expect(t.wallets.at(-1)?.lastSettlement).toEqual({
      day: 1,
      fuel: 0,
      versement: 10_000,
      share: -9400,
    });
  });

  it('stops reporting after leaving the room', () => {
    const t = setup();
    t.synced.frame();
    t.events.emit(connectionStatusChanged, { status: 'offline' });
    t.wallet.balance = 600;
    t.synced.frame();
    expect(t.wallets).toHaveLength(1);
    t.synced.dispose();
  });
});
