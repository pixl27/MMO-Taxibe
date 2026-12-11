# Economy and day cycle, client part (M9)

Reports what the server syncs about time and money: the game clock and the local player's wallet. Shows nothing itself: the HUD (M13) and anything that follows the time of day listen to its events.

## Files

| File | What it does |
|---|---|
| `organisms/synced-economy.ts` | Reads `clock` and this session's `wallets` entry from the joined room; counts the clock on between whole-second updates (at most one second ahead); emits `gameClockChanged` once per game minute and `walletChanged` when a value changes |
| `module.ts` | Runs it each frame |
| `sandbox/` | Developer page: connects and shows the clock and wallet |

## Inputs and outputs

- **In:** `roomJoined`, `connectionStatusChanged` (Networking); config `client/time.json`.
- **Out:** `gameClockChanged` (`ClockReading`), `walletChanged` (`WalletView`, amounts in whole ariary).

## Try it

Start the server (`corepack pnpm --filter @taxibe/server start`) and the client (`corepack pnpm dev:client`), open `/src/economy/sandbox/index.html`, press **Connect**: the clock starts at day 1, about 05:00. To earn fares, play the game in another tab under the same name and stop at a stop with people waiting; the sandbox's balance goes up by the line's fare (600 Ar) per passenger.

## Tests

`economy.test.ts`: the clock once per game minute, counted on between updates; only this player's wallet, only on change; nothing after leaving.
