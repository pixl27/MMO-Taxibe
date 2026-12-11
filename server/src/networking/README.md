# Networking, server part (M5)

Serves every room in Core's room registry through Colyseus, and provides the test room `world`. Overview, interface and config: `shared/src/networking/README.md`.

## Files

| File | What it does |
|---|---|
| `module.ts` | Registers the `world` room in `init()`, opens the port in `start()` (after every module registered its rooms), closes it in `stop()`. `createNetworkingModule({ port, onListening })` for tests and sandboxes |
| `game-server.ts` | Colyseus server with the WebSocket transport (max message size from config), no banner, shutdown left to Core |
| `world-room.ts` | The test room: name check, fixed-step input handling, seat hold on drops, connection events, world features. Dependencies come in through a closure, never room options (Colyseus merges client join options into them) |
| `world-features.ts` | How other modules add synced state and per-step logic to the world room without editing it (see below) |
| `world-movement.ts` | How players move: pluggable (see below); the test-mover dot by default |
| `sandbox.ts` | Headless sandbox |

## Inputs and outputs

- **In:** `SERVER_PORT` (or `server/network.json` `defaultPort`), `server/network.json`, `client/network.json` (stand-in movement), rooms, world features and a world movement registered by other modules, client connections.
- **Out:** events `playerConnected`, `playerDropped`, `playerReconnected`, `playerLeft`; room state to clients.

## World features

A module that needs to live inside the world room (passengers, later traffic or weather) emits `worldFeatureRegistered` in its `init()` (with `dependsOn: ['networking']`):

- `stateFields`: extra Colyseus schema fields for the room state (e.g. `{ passengers: t.map(PassengerState) }`). Two features using the same field name stop the server at start.
- `refusesJoin(join)`: return true to refuse a join before it happens (code 4403, `networking.errors.joinRefused`), e.g. an unknown crew role.
- `create(context)` once per room, with the room id, the state, the players, a seeded generator (per room and feature), a logger and `send(sessionId, type, payload)`. It returns `adjustCommands(commands)` (before the players move, every server step: may replace a player's input, e.g. Crews stopping a dropped driver's bus), `step(dt)` (after the players moved, every server step), `playerJoining(sessionId, player, join)` (before the player is placed: may set `hasVehicle` and `ridesWith`), `messages` (the feature's own client messages by type, e.g. `crew.takeSeat`; payloads are raw client data to validate), `playerLeft(sessionId)` and `dispose()`.
- The join options carry an optional `crew` value that Networking passes through unread, for the features that care (crews, M8).

On the client, the feature reads its field from the state given by Networking's `roomJoined` event.

## World movement

One module may emit `worldMovementRegistered` in its `init()` (driving does: real vans, `server/src/driving/`). A second one stops the server at start. Without one, players are test-mover dots spread `spawnSpacingMeters` apart. Per room, `create()` returns:

- `join(sessionId, player, slot)`: place a new player (write their state fields); `slot` counts joins in the room. A player with `hasVehicle` false gets no vehicle.
- **Riders:** after each movement step the room copies every rider's pose from the vehicle they ride in (`ridesWith`, `followRiders()`), so movement never needs to know about them.
- `step(dt, players, commands)`: every server step, before the world features; `commands` holds this step's input per player (missing: none arrived in time).
- `leave(sessionId)` and `dispose()`.

## Sandbox

```
corepack pnpm --filter @taxibe/server sandbox:networking
```

Starts the real server on a free port with 120 ms of simulated lag, joins two bots (Rabe drives straight, Soa in a curve), drops Rabe's connection at 3 s on purpose and prints each second what Soa sees. Expected: both players move; Rabe is dropped, the server holds the seat, Rabe reconnects within a second and keeps moving; both leave at the end.

## Tests

`networking.test.ts` runs the real server on a free port with real SDK clients: listening without a callback, refusing bad names, server-side movement, seat hold and reconnection, removal after the hold time, disconnection for too many messages and for an oversized message, a second room copy when full, and a world feature replacing a player's input. Input bounds are tested in `shared/src/networking/networking.test.ts` (the wire format itself keeps axes within -1..1).
