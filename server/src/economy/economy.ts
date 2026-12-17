// The economy of one server (M9): writes fares to the ledger as buses earn them, adds up the
// distance each bus drives and the fuel it buys, remembers who crewed each bus today, and settles
// every bus at night: versement from the bus, then what's left after fuel and versement shared
// equally by its crew (design notes 1.20). Ledger writes are queued one after another, so balances follow the ledger's order.
import {
  daySettled,
  ledgerEntryAdded,
  settleDay,
  splitShares,
  type AccountId,
  type EconomyConfig,
  type EventBus,
  type LedgerEntryInput,
  type LedgerKind,
  type LedgerStore,
  type Logger,
} from '@taxibe/shared';

/** One bus's day so far. */
export interface BusDay {
  earnedToday: number;
  faresToday: number;
  metersToday: number;
  /** Bought at the fuel station today (already in the ledger). Unit: whole ariary. */
  fuelToday: number;
  /** Traffic fines today, already in the ledger. */
  finesToday: number;
  /** Player accounts that crewed it today, driver first. */
  readonly crew: AccountId[];
}

/** What a player has: their balance (kept in step with the ledger) and last settlement. */
export interface PlayerMoney {
  balance: number;
  lastSettlement?: { day: number; fuel: number; fines: number; versement: number; share: number };
}

export interface Economy {
  /** The day fares and distance count for. */
  readonly day: number;
  bus(bus: AccountId): Readonly<BusDay> | undefined;
  player(account: AccountId): Readonly<PlayerMoney> | undefined;
  /** A player crews a bus today (drivers first). */
  addCrew(bus: AccountId, player: AccountId): void;
  /** A fare earned now by a bus. Resolves once it is in the ledger. */
  earnFare(bus: AccountId, amount: number, ref: string): Promise<void>;
  /** A fare a bus gives back now (it was emptied, design notes 1.6). Resolves once in the ledger. */
  refundFare(bus: AccountId, amount: number, ref: string): Promise<void>;
  /**
   * Takes `amount` from a player if their balance covers it. Resolves to false (nothing written)
   * if it doesn't.
   */
  spend(account: AccountId, amount: number, ref: string): Promise<boolean>;
  /** Fuel a bus buys now, written to the ledger at once (the bus may go below 0). */
  buyFuel(bus: AccountId, amount: number, ref: string): Promise<void>;
  /** A traffic fine, written to the ledger at once (the bus may go below 0). */
  chargeFine(bus: AccountId, amount: number, ref: string): Promise<void>;
  /** Distance a bus drove now (already checked by the caller). Unit: meters. */
  addDistance(bus: AccountId, meters: number): void;
  /** Settles `day` for every bus active that day (night start). */
  settle(day: number): Promise<void>;
  /** A new day starts: buses start again from nothing. */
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
  const buses = new Map<AccountId, BusDay>();
  const players = new Map<AccountId, PlayerMoney>();
  let day = 1;
  let queue: Promise<unknown> = Promise.resolve();

  function busDay(bus: AccountId): BusDay {
    let entry = buses.get(bus);
    if (!entry)
      buses.set(
        bus,
        (entry = {
          earnedToday: 0,
          faresToday: 0,
          metersToday: 0,
          fuelToday: 0,
          finesToday: 0,
          crew: [],
        }),
      );
    return entry;
  }

  function money(account: AccountId): PlayerMoney {
    let entry = players.get(account);
    if (!entry) players.set(account, (entry = { balance: 0 }));
    return entry;
  }

  /** Runs after everything queued before it. */
  function enqueue<T>(job: () => Promise<T>): Promise<T> {
    const done = queue.then(job);
    queue = done.catch((error: unknown) => logger.error('Ledger write failed', error));
    return done;
  }

  /** A player's cached balance changes only once the ledger has the entry. */
  async function append(input: LedgerEntryInput): Promise<void> {
    const entry = await ledger.append(input);
    if (!buses.has(entry.account)) money(entry.account).balance += entry.amount;
    events.emit(ledgerEntryAdded, entry);
  }

  const write = (input: LedgerEntryInput): Promise<void> => enqueue(() => append(input));

  /** Queues a bus's whole night together, so no later fare lands between its rows. */
  function settleBus(bus: AccountId, today: BusDay, settledDay: number): Promise<void> {
    const charges = settleDay({ account: bus, day: settledDay, fares: today.faresToday }, config);
    const charged = (kind: LedgerKind): number =>
      charges.filter((e) => e.kind === kind).reduce((sum, e) => sum - e.amount, 0);
    const { fuelToday: fuel, finesToday: fines } = today;
    const versement = charged('versement');
    const shares = splitShares(today.earnedToday - fuel - fines - versement, today.crew);
    const rows: LedgerEntryInput[] = [...charges];
    for (const share of shares) {
      const ref = `${bus} day ${settledDay}`;
      rows.push(
        {
          account: bus,
          amount: -share.amount,
          kind: 'crewShare',
          counterparty: share.account,
          day: settledDay,
          ref,
        },
        {
          account: share.account,
          amount: share.amount,
          kind: 'crewShare',
          counterparty: bus,
          day: settledDay,
          ref,
        },
      );
    }
    const queued = rows.map(write);
    return Promise.all(queued).then(() => {
      for (const account of today.crew) {
        const member = money(account);
        const share = shares.find((s) => s.account === account)?.amount ?? 0;
        member.lastSettlement = { day: settledDay, fuel, fines, versement, share };
        events.emit(daySettled, {
          account,
          bus,
          day: settledDay,
          fuel,
          fines,
          versement,
          share,
          balance: member.balance,
        });
      }
    });
  }

  return {
    get day() {
      return day;
    },
    bus: (bus) => buses.get(bus),
    player: (account) => players.get(account),
    addCrew(bus, player) {
      const crew = busDay(bus).crew;
      if (!crew.includes(player)) crew.push(player);
      money(player);
    },
    async earnFare(bus, amount, ref) {
      const today = busDay(bus);
      today.faresToday++;
      today.earnedToday += amount;
      await write({ account: bus, amount, kind: 'fare', day, ref });
    },
    async refundFare(bus, amount, ref) {
      const today = busDay(bus);
      today.faresToday = Math.max(0, today.faresToday - 1);
      today.earnedToday -= amount;
      await write({ account: bus, amount: -amount, kind: 'refund', day, ref });
    },
    spend: (account, amount, ref) =>
      enqueue(async () => {
        if (!(amount > 0)) throw new Error(`Purchase "${ref}": the price must be above 0`);
        if (money(account).balance < amount) return false;
        await append({ account, amount: -amount, kind: 'purchase', day, ref });
        return true;
      }),
    async buyFuel(bus, amount, ref) {
      if (!(amount > 0)) throw new Error(`Fuel "${ref}": the price must be above 0`);
      busDay(bus).fuelToday += amount;
      await write({ account: bus, amount: -amount, kind: 'fuel', day, ref });
    },
    async chargeFine(bus, amount, ref) {
      if (!(amount > 0)) throw new Error(`Fine "${ref}": the amount must be above 0`);
      busDay(bus).finesToday += amount;
      await write({ account: bus, amount: -amount, kind: 'fine', day, ref });
    },
    addDistance(bus, meters) {
      if (meters > 0) busDay(bus).metersToday += meters;
    },
    async settle(settledDay) {
      // A bus that neither earned, drove, bought fuel nor was fined has nothing to settle
      const nights = [...buses]
        .filter(
          ([, today]) =>
            today.faresToday > 0 ||
            today.metersToday > 0 ||
            today.fuelToday > 0 ||
            today.finesToday > 0,
        )
        .map(([bus, today]) => settleBus(bus, today, settledDay));
      await Promise.all(nights);
    },
    startDay(newDay) {
      day = newDay;
      buses.clear();
    },
    async idle() {
      await queue;
    },
  };
}
