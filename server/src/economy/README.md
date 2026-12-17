# Economy, server part (M9)

Keeps the money ledger and each player's day: fares as they are earned, the distance driven, the fuel bought at the station, the traffic fines, and the night settlement (that fuel, the fines and the versement). Rules: `shared/src/economy/README.md`; design notes 1.5 and 1.17.

## Files

| File | What it does |
|---|---|
| `memory-ledger.ts` | `createMemoryLedger()`: the `LedgerStore` in memory (MVP): append-only, numbered, frozen entries; refuses invalid ones. Lost when the server restarts; PostgreSQL implements the same interface with accounts (M15) |
| `economy.ts` | `createEconomy()`, per bus (design notes 1.20): `earnFare(bus)`, `addDistance(bus)`, `addCrew(bus, player)`, `buyFuel(bus, amount, ref)` (writes the `fuel` row on the bus at once, even below 0; asked through `fuelPurchaseRequested`), `chargeFine(bus, amount, ref)` (the same for a traffic fine, asked through `fineCharged`), `spend(player, amount)` (checks the balance and writes the `purchase` row in one queued step), `settle(day)` (each bus that earned, drove, bought fuel or was fined: the day's fuel and fines are already on the bus, the versement is taken, then `splitShares` of the rest to its crew as `crewShare` rows, so the bus ends at 0), `startDay(day)`. Ledger writes are queued in order (a night's rows stay together); a player's cached balance changes only once the ledger has the entry. Emits `ledgerEntryAdded`, `daySettled` (per crew member) |
| `world-feature.ts` | Per world room: counts each bus's distance (its driver's vehicle; moves faster than `maxCountedSpeedMetersPerSecond` are resets, not driving), books fares on `passengerPaid` (whoever collected them) and refunds on `passengerRefunded` (a `refund` row out of the bus, taken off its day), records crews from `crewMemberJoined`, and syncs each player's `wallets` entry (their balance, today's numbers of their bus, their last share) |
| `module.ts` | Wires it: settles on `dayPhaseChanged` night, starts the next day on service |
| `sandbox.ts` | Fast-forwards 3 game days of made-up work through the real clock, announcer, economy and ledger, with the real config; prints each day's numbers |

## Inputs and outputs

- **In:** `server/economy.json`; `dayPhaseChanged` (Time); `passengerPaid` and `passengerRefunded` with the bus and fare (Passengers); `crewMemberJoined` (Crews); `purchaseRequested` (any shop, answered through its `done`); player positions in the room.
- **Out:** the ledger (player accounts `player:<name>`, bus accounts `bus:<id>`); events `ledgerEntryAdded`, `daySettled`; the `wallets` map in the room state.

## MVP limits

- Accounts are test names (`player:<name>`): two players with the same name share one wallet. Accounts and PostgreSQL come with M15.
- Every wallet is synced to the whole room (small, test data only). Per-player views come with accounts.
- Who collects a fare is not the economy's business: Crews (M8) collects on boarding for buses without a receveur, the receveur (M30) by hand. Refunds (design notes 1.6) use the `refund` kind.
- A bus id is its driver's session id: a driver who leaves and rejoins starts a new bus.

## Try it

- Numbers without a server: `corepack pnpm --filter @taxibe/server sandbox:economy` (edit the scenario at the top of `sandbox.ts`, or `shared/config/server/economy.json`).
- Live: start the server and client, open `/src/economy/sandbox/index.html` (client README).

## Tests

`economy.test.ts`: the memory ledger, fares, refunds and settlement (fuel only on a day without fares, no `-0`), the ledger order of a night's rows, and the real server with a real client and a fast-forwarded clock: fares on boarding reach the wallet, night settles the day.
