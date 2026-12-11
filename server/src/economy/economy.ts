// The economy of one server (M9): writes fares to the ledger as they are earned, adds up the
// distance each player drives, and settles every player's day at night (fuel, versement).
// Ledger writes are queued one after another, so balances follow the ledger's order.
import {
  daySettled,
  ledgerEntryAdded,
  settleDay,
  type AccountId,
  type EconomyConfig,
  type EventBus,
  type LedgerEntryInput,
  type LedgerKind,
  type LedgerStore,
  type Logger,
} from '@taxibe/shared';

/** One account's day so far, plus its balance (kept in step with the ledger). */
export interface AccountDay {
  balance: number;
  earnedToday: number;
  faresToday: number;
  metersToday: number;
  lastSettlement?: { day: number; fuel: number; versement: number };
}

export interface Economy {
  /** The day fares and distance count for. */
  readonly day: number;
  account(account: AccountId): Readonly<AccountDay> | undefined;
  /** A fare earned now. Resolves once it is in the ledger. */
  earnFare(account: AccountId, amount: number, ref: string): Promise<void>;
  /** Distance driven now (already checked by the caller). Unit: meters. */
  addDistance(account: AccountId, meters: number): void;
  /** Settles `day` for every account active that day (night start). */
  settle(day: number): Promise<void>;
  /** A new day starts: today's counters go back to 0. */
  startDay(day: number): void;
  /** Resolves when every queued ledger write is done (tests, shutdown). */
  idle(): Promise<void>;
}

export interface EconomyOptions {
  readonly config: EconomyConfig;
  readonly ledger: LedgerStore;
  readonly events: EventBus;
  readonly logger: Logger;
}

export function createEconomy(options: EconomyOptions): Economy {
  const { config, ledger, events, logger } = options;
  const accounts = new Map<AccountId, AccountDay>();
  let day = 1;
  let queue: Promise<unknown> = Promise.resolve();

  function get(account: AccountId): AccountDay {
    let entry = accounts.get(account);
    if (!entry) {
      entry = { balance: 0, earnedToday: 0, faresToday: 0, metersToday: 0 };
      accounts.set(account, entry);
    }
    return entry;
  }

  /** Queues a write; the cached balance changes only once the ledger has the entry. */
  function write(input: LedgerEntryInput): Promise<void> {
    const done = queue.then(async () => {
      const entry = await ledger.append(input);
      get(entry.account).balance += entry.amount;
      events.emit(ledgerEntryAdded, entry);
    });
    queue = done.catch((error: unknown) => logger.error('Ledger write failed', error));
    return done;
  }

  return {
    get day() {
      return day;
    },
    account: (account) => accounts.get(account),
    async earnFare(account, amount, ref) {
      const state = get(account);
      state.faresToday++;
      state.earnedToday += amount;
      await write({ account, amount, kind: 'fare', day, ref });
    },
    addDistance(account, meters) {
      if (meters > 0) get(account).metersToday += meters;
    },
    async settle(settledDay) {
      const writes: Promise<void>[] = [];
      for (const [account, state] of accounts) {
        const entries = settleDay(
          { account, day: settledDay, metersDriven: state.metersToday, fares: state.faresToday },
          config,
        );
        if (entries.length === 0) continue;
        // What was charged, as positive amounts (0, never -0, when nothing was)
        const charged = (kind: LedgerKind): number =>
          entries.filter((e) => e.kind === kind).reduce((sum, e) => sum - e.amount, 0);
        const fuel = charged('fuel');
        const versement = charged('versement');
        // Queued together now, so no later fare lands between a night's rows in the ledger
        const queued = entries.map(write);
        writes.push(
          Promise.all(queued).then(() => {
            state.lastSettlement = { day: settledDay, fuel, versement };
            events.emit(daySettled, {
              account,
              day: settledDay,
              fuel,
              versement,
              balance: state.balance,
            });
          }),
        );
      }
      await Promise.all(writes);
    },
    startDay(newDay) {
      day = newDay;
      for (const state of accounts.values()) {
        state.earnedToday = 0;
        state.faresToday = 0;
        state.metersToday = 0;
      }
    },
    async idle() {
      await queue;
    },
  };
}
