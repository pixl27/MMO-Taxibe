# Economy, server part (M9)

Keeps the money ledger and each player's day: fares as they are earned, the distance driven, and the night settlement (fuel, versement). Rules: `shared/src/economy/README.md`; design notes 1.5 and 1.17.

## Files

| File | What it does |
|---|---|
| `memory-ledger.ts` | `createMemoryLedger()`: the `LedgerStore` in memory (MVP): append-only, numbered, frozen entries; refuses invalid ones. Lost when the server restarts; PostgreSQL implements the same interface with accounts (M15) |
| `economy.ts` | `createEconomy()`: `earnFare`, `addDistance`, `settle(day)`, `startDay(day)`. Ledger writes are queued in order (a night's rows stay together); the cached balance changes only once the ledger has the entry. Emits `ledgerEntryAdded`, `daySettled` |
| `world-feature.ts` | Per world room: counts each player's distance (moves faster than `maxCountedSpeedMetersPerSecond` are resets, not driving), collects the fare on `passengerBoarded` while `standInFareCollection` is on (then sends `passengerFarePaid`), and syncs each player's `wallets` entry |
| `module.ts` | Wires it: settles on `dayPhaseChanged` night, starts the next day on service |
| `sandbox.ts` | Fast-forwards 3 game days of made-up work through the real clock, announcer, economy and ledger, with the real config; prints each day's numbers |

## Inputs and outputs

- **In:** `server/economy.json`; `dayPhaseChanged` (Time); `passengerBoarded` with the line's fare (Passengers); player names and positions in the room.
- **Out:** the ledger; events `ledgerEntryAdded`, `daySettled`, `passengerFarePaid` (stand-in collection); the `wallets` map in the room state.

## MVP limits

- Accounts are test names (`player:<name>`): two players with the same name share one wallet. Accounts and PostgreSQL come with M15.
- Every wallet is synced to the whole room (small, test data only). Per-player views come with accounts.
- Until the receveur exists (M8), passengers pay as they board. M8 turns `standInFareCollection` off and collects by hand; refunds (design notes 1.6) use the `refund` kind.

## Try it

- Numbers without a server: `corepack pnpm --filter @taxibe/server sandbox:economy` (edit the scenario at the top of `sandbox.ts`, or `shared/config/server/economy.json`).
- Live: start the server and client, open `/src/economy/sandbox/index.html` (client README).

## Tests

`economy.test.ts`: the memory ledger, fares and settlement (fuel only on a day without fares, no `-0`), the ledger order of a night's rows, and the real server with a real client and a fast-forwarded clock: fares on boarding reach the wallet, night settles the day.
