# Networking, server part (M5)

Serves every room in Core's room registry through Colyseus, and provides the test room `world`. Overview, interface and config: `shared/src/networking/README.md`.

## Files

| File | What it does |
|---|---|
| `module.ts` | Registers the `world` room in `init()`, opens the port in `start()` (after every module registered its rooms), closes it in `stop()`. `createNetworkingModule({ port, onListening })` for tests and sandboxes |
| `game-server.ts` | Colyseus server with the WebSocket transport (max message size from config), no banner, shutdown left to Core |
| `world-room.ts` | The test room: name check, fixed-step input handling, seat hold on drops, connection events, world features. Dependencies come in through a closure, never room options (Colyseus merges client join options into them) |
| `world-features.ts` | How other modules add synced state and per-step logic to the world room without editing it (see below) |
| `sandbox.ts` | Headless sandbox |

## Inputs and outputs

- **In:** `SERVER_PORT` (or `server/network.json` `defaultPort`), `server/network.json`, `client/network.json` (stand-in movement), rooms and world features registered by other modules, client connections.
- **Out:** events `playerConnected`, `playerDropped`, `playerReconnected`, `playerLeft`; room state to clients.

## World features

A module that needs to live inside the world room (passengers, later traffic or weather) emits `worldFeatureRegistered` in its `init()` (with `dependsOn: ['networking']`):

- `stateFields`: extra Colyseus schema fields for the room state (e.g. `{ passengers: t.map(PassengerState) }`). Two features using the same field name stop the server at start.
- `create(context)` once per room, with the room id, the state, the players, a seeded generator (per room and feature) and a logger. It returns `step(dt)` (after the players moved, every server step), `playerLeft(sessionId)` and `dispose()`.

On the client, the feature reads its field from the state given by Networking's `roomJoined` event.

## Sandbox

```
corepack pnpm --filter @taxibe/server sandbox:networking
```

Starts the real server on a free port with 120 ms of simulated lag, joins two bots (Rabe drives straight, Soa in a curve), drops Rabe's connection at 3 s on purpose and prints each second what Soa sees. Expected: both players move; Rabe is dropped, the server holds the seat, Rabe reconnects within a second and keeps moving; both leave at the end.

## Tests

`networking.test.ts` runs the real server on a free port with real SDK clients: listening without a callback, refusing bad names, server-side movement, seat hold and reconnection, removal after the hold time, disconnection for too many messages and for an oversized message, a second room copy when full. Input bounds are tested in `shared/src/networking/networking.test.ts` (the wire format itself keeps axes within -1..1).
