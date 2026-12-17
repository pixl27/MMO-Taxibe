// The economy the server syncs into the world room: the world clock (whole seconds, counted on
// locally between updates) and the local player's wallet. Reports changes only: the clock once
// per game minute (gameClockChanged), the wallet when a value changes (walletChanged).
//   roomJoined / connectionStatusChanged → in
//   gameClockChanged / walletChanged     → out
import {
  CLOCK_STATE_FIELD,
  connectionStatusChanged,
  gameClockChanged,
  MS_PER_SECOND,
  readClock,
  roomJoined,
  walletChanged,
  WALLETS_STATE_FIELD,
  type ClockReading,
  type EventBus,
  type TimeConfig,
  type WalletState,
  type WalletView,
} from '@taxibe/shared';

const METERS_PER_HECTOMETER = 100;

/** The part of the room state this reads (synced by Colyseus). */
interface EconomyRoomState {
  readonly [CLOCK_STATE_FIELD]?: { readonly worldSeconds: number };
  readonly [WALLETS_STATE_FIELD]?: { get(sessionId: string): WalletState | undefined };
}

export interface SyncedEconomy {
  /** Call once per rendered frame. */
  frame(): void;
  dispose(): void;
}

export interface SyncedEconomyOptions {
  readonly events: EventBus;
  readonly time: TimeConfig;
  /** Milliseconds, monotonic (performance.now in the browser). */
  readonly now: () => number;
}

function sameMinute(a: ClockReading | undefined, b: ClockReading): boolean {
  return a?.day === b.day && a.phase === b.phase && a.hour === b.hour && a.minute === b.minute;
}

function sameWallet(a: WalletView | undefined, b: WalletView): boolean {
  return (
    a?.balance === b.balance &&
    a.earnedToday === b.earnedToday &&
    a.faresToday === b.faresToday &&
    a.metersToday === b.metersToday &&
    a.lastSettlement?.day === b.lastSettlement?.day
  );
}

export function createSyncedEconomy(options: SyncedEconomyOptions): SyncedEconomy {
  const { events, time, now } = options;
  let state: EconomyRoomState | undefined;
  let sessionId: string | undefined;
  // The last synced clock value and when it arrived, to count on between updates
  let syncedSeconds = -1;
  let syncedAt = 0;
  let lastClock: ClockReading | undefined;
  let lastWallet: WalletView | undefined;

  const offJoined = events.on(roomJoined, (room) => {
    state = room.state as EconomyRoomState;
    sessionId = room.sessionId;
  });
  const offStatus = events.on(connectionStatusChanged, ({ status }) => {
    if (status !== 'offline' && status !== 'failed') return;
    state = undefined;
    sessionId = undefined;
    syncedSeconds = -1;
    lastClock = undefined;
    lastWallet = undefined;
  });

  function frameClock(): void {
    const worldSeconds = state?.[CLOCK_STATE_FIELD]?.worldSeconds;
    if (worldSeconds === undefined) return;
    if (worldSeconds !== syncedSeconds) {
      syncedSeconds = worldSeconds;
      syncedAt = now();
    }
    // Never more than a second ahead of the server (the next whole second is on its way)
    const since = Math.min(1, (now() - syncedAt) / MS_PER_SECOND);
    const reading = readClock(syncedSeconds + since, time);
    if (sameMinute(lastClock, reading)) return;
    lastClock = reading;
    events.emit(gameClockChanged, reading);
  }

  function frameWallet(): void {
    const wallet =
      sessionId === undefined ? undefined : state?.[WALLETS_STATE_FIELD]?.get(sessionId);
    if (!wallet) return;
    const view: WalletView = {
      balance: wallet.balance,
      earnedToday: wallet.earnedToday,
      faresToday: wallet.faresToday,
      metersToday: wallet.hectometersToday * METERS_PER_HECTOMETER,
      ...(wallet.settledDay > 0 && {
        lastSettlement: {
          day: wallet.settledDay,
          fuel: wallet.settledFuel,
          fines: wallet.settledFines,
          versement: wallet.settledVersement,
          share: wallet.settledShare,
        },
      }),
    };
    if (sameWallet(lastWallet, view)) return;
    lastWallet = view;
    events.emit(walletChanged, view);
  }

  return {
    frame() {
      if (!state) return;
      frameClock();
      frameWallet();
    },
    dispose() {
      offJoined();
      offStatus();
    },
  };
}
