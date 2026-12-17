# Economy and day cycle, shared part (M9)

The rules of money and time, the same on the server, in clients and in tools. Pure, client-safe (no Zod, no Node APIs). Design: `docs/design-notes.md` 1.5 (day cycle) and 1.17 (money is a ledger).

## Files

| File | What it does |
|---|---|
| `clock.ts` | `readClock(worldSeconds, config)`: day number, phase (`service` / `night`), game hour and minute, real seconds left in the phase. `daySeconds(config)` |
| `ledger.ts` | Ledger rules: entry kinds (`fare`, `refund`, `fuel`, `fine`, `versement`; new kinds come with their modules), `invalidEntryReason()` (whole, non-zero ariary, known kind, day 1+), `sumBalance()`, account ids (`playerAccount(name)`, `NPC_BUS_OWNER`) and the `LedgerStore` interface the server implements |
| `settlement.ts` | `settleDay(activity, config)`: the ledger entries of a night (the versement to the bus owner if at least one fare was earned; fuel is bought at the station during the day, `fuelPurchaseRequested`) |
| `events.ts` | Server: `dayPhaseChanged`, `ledgerEntryAdded`, `daySettled`. Client: `gameClockChanged` (once per game minute), `walletChanged` (`WalletView`) |
| `state.ts` | What clients see, synced in the world room: `clock` (`ClockState`: whole seconds since day 1) and `wallets` (`WalletState` per session: balance, today's fares, earnings and distance in hectometers, the last settlement) |
| `config.schema.ts`, `config.ts` | `client/time.json` (day length and hours) and `server/economy.json` (versement, diesel price and use, distance check, stand-in fare collection) |

## Inputs and outputs

- **In:** config `client/time.json`, `server/economy.json`; a line variant's `fare` (lines data).
- **Out:** the functions, events and synced state above.

## Values (first guesses, to tune in M23)

A 1-hour day: 50 minutes of service (05:00 to 21:00), 10 of night. Versement 10,000 Ar per worked day. Diesel 5,200 Ar/L at 12 L/100 km. With line 0's 600 Ar fare, the server sandbox's made-up day (about 100 fares and 25 km) ends at about +36,000 Ar.

## Tests

`economy.test.ts`: the clock (phase lengths, game hours at their own speed), ledger rules and settlement (no versement on a day without fares).
