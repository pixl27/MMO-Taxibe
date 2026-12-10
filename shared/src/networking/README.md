# Networking (M5)

Connects players to the authoritative game server (Colyseus) and keeps everyone's view in sync. Design decisions: `docs/design-notes.md` 1.17, "Networking".

| Folder | Contents |
|---|---|
| `shared/src/networking/` | Wire formats, events, config, name rules, the stand-in movement rule (this README) |
| `server/src/networking/` | Colyseus server, the test room, sandbox |
| `client/src/networking/` | Connection, prediction, sandbox page |

## How it works

1. The client joins the `world` room with a player name (test login until M15). The server checks the name (`parseJoinOptions`) and refuses bad ones with code `JOIN_ERRORS.invalidName`.
2. Every server step (30 per second), the client sends one `MoveInput` (throttle and steering, one byte each). The server clamps it and applies one input per step with the shared `applyMoveInput`; without input, the player stands still.
3. The server sends the changed state (`WorldState`: players with name, position, heading, connected) 10 times per second.
4. The client predicts its own player (applies its inputs at once, rewinds and replays when the server's state arrives, blends corrections in) and draws the others slightly in the past, interpolated.
5. A dropped connection keeps the player's seat for `reconnectSeconds`; the client reconnects on its own.

`applyMoveInput` moves a dot. It is a stand-in until driving (M4) runs on the server; then the room and the client's prediction call the vehicle rules instead.

## Interface (`index.ts`, client-safe)

| Export | What it is |
|---|---|
| `WORLD_ROOM`, `MoveInput`, `PlayerState`, `WorldState`, `JoinOptions` | Room name and wire formats (Colyseus schemas) |
| `playerConnected`, `playerDropped`, `playerReconnected`, `playerLeft` | Server events, payload `{ sessionId, name }` |
| `connectRequested`, `disconnectRequested`, `moveIntentChanged` | Client events other modules emit to drive the connection |
| `connectionStatusChanged`, `roomJoined`, `playersRendered` | Client events other modules listen to (status with a translation key on failure; the joined room's synced state, for modules that add fields to it on the server; players to draw each frame) |
| `cleanPlayerName`, `parseJoinOptions`, `JOIN_ERRORS`, `JOIN_ERROR_KEYS` | Name rules and join errors |
| `applyMoveInput` | Stand-in movement, shared by server and prediction |
| `clientNetworkConfig`, `serverNetworkConfig` | Config keys |

Other modules never import Colyseus: they use these events, and register their own rooms with `context.rooms.register(name, RoomClass)` in their server `init()`.

## Config

- `shared/config/client/network.json`: server path, reconnection, interpolation delay, correction smoothing, stand-in movement.
- `shared/config/server/network.json`: default port, players per room, steps and updates per second, seat hold time, rate limits, input buffer, name rules, spawn spacing.

## Run and test

```
corepack pnpm --filter @taxibe/server start                 # the game server (port 2567)
corepack pnpm dev:client                                    # then open /src/networking/sandbox/index.html
corepack pnpm --filter @taxibe/server sandbox:networking    # headless: two bots, lag, a dropped connection
corepack pnpm test
```

Production: put a reverse proxy (e.g. Caddy or nginx) in front, serving the game over HTTPS and forwarding `/net` (with WebSocket upgrade) to the game server's port. Only the proxy is public.
