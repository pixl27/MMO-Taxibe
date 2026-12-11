# Networking, client part (M5)

Connects the game to the server and predicts the local player. Overview, interface and config: `shared/src/networking/README.md`.

## Inputs and outputs (events only)

- **In:** `connectRequested { name, crew? }` (the crew choice goes with the join, unread), `disconnectRequested`, `moveIntentChanged { throttle, steer, handbrake?, reset? }` (kept until changed; a reset is sent with one step only), `localVehicleOffered { vehicle }` (driving's van, see below), `messageToServer { type, payload }` (a module's own message, e.g. `crew.takeSeat`).
- **Out:** `connectionStatusChanged` (`connecting`, `connected`, `dropped`, `reconnected`, `offline`, `failed` with a translation key), `roomJoined` (the room's synced state, for modules whose server part adds world features), `playersRendered` once per frame while in a room (reused array: read it during the event; each player says `hasVehicle` and `ridesWith`), `messageFromServer { type, payload }` for every message the server sends this client (payload unchecked: parse it).

The game page loads the module but does not connect until something emits `connectRequested` (the start box of the UI).

**Predicting a vehicle:** when driving has offered a `PredictedVehicle` before the local player appears in the room, the session predicts with it (`predict.sim`): each input sent steps the vehicle (`step(command, dt, live)`), each server answer puts it back in the server's state (`adopt(player)`) and replays the inputs not handled yet (`live` false). The rendered pose (smoothed corrections, snaps past `correctionSnapMeters`) comes back as the local `PlayerView`. Without an offered vehicle, the test-mover dot is predicted instead (sandboxes). A player without a vehicle of their own (a receveur riding a bus) is not predicted and sends no input: the server moves them with the bus.

## Files

| File | What it does |
|---|---|
| `module.ts` | Turns the events into a session; `createNetworkingModule({ openSession, location, now })` for tests |
| `session.ts` | One room connection: join, reconnection settings, one input per server step, prediction (Colyseus `Predict`: `sim` for the offered vehicle or reconciler for the dot, interpolation of position and rotation for the others) |
| `endpoint.ts` | Server address: same host and port as the page, under the config path, or the `VITE_GAME_SERVER_URL` build setting (a server on another origin, e.g. the hosted test version); always WSS on HTTPS pages |
| `sandbox/` | Sandbox page |

## Sandbox

Start the game server (`corepack pnpm --filter @taxibe/server start`) and `corepack pnpm dev:client`, then open http://localhost:5173/src/networking/sandbox/index.html. Click Connect, drive with W/A/S/D or the arrows. Open a second tab with another name: each tab shows its own player in blue (moves at once, predicted) and the other in red (smooth, slightly delayed). Stop and restart the server: the status shows the drop, then the reconnection attempts.

## Tests

`networking.test.ts`: endpoint rules, join error keys, the module with a fake session (connect once, input forwarded, players reported each frame, leave). The real connection is covered by the server's tests.
