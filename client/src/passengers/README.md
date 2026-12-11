# Passengers (M7, client part)

Runs the bus route in the test city: stop signs, people waiting and getting off, and the free / working status of the bus. It also reports the passengers the server syncs into the world room (`organisms/synced-passengers.ts`). The rules come from `shared/src/passengers/`.

## Inputs and outputs

- **In:** `cityOpened` (the city layout and its route, sent by driving), `vehicleTelemetry` (bus position and speed), `runAssigned` (a route to drive, from a cooperative mission, or `null` for free roam), `shared/config/client/passengers.json`, the sidewalk height from `city.json`.
- **In (server passengers):** `roomJoined` (Networking: the room's synced state), `connectionStatusChanged`.
- **Out:** `runChanged` when the run view changes while assigned (status, next stop, riders); `runFinished` at the end of each loop; meshes in the render scene; `passengersRendered` every frame while in a room: the waiting passengers (id, variant, position) and, per bus, riders, unpaid riders and whether someone asked to stop (objects reused between frames). Online, the server crowd draws the waiting ones in the city, the run spawns no people of its own (`waitingPerStop [0, 0]`) and the run panel shows this player's riders from the room state.

## Structure (Atomic Design)

| Level | Files | Job |
|---|---|---|
| atoms | `queue.ts`, `sidewalk.ts` | Where each person stands at a stop; a route point moved onto the sidewalk beside it |
| organisms | `stop-signs.ts`, `crowd.ts`, `guide.ts`, `bus-run.ts`, `synced-passengers.ts` | Signs (2 instanced meshes, terminus in red), people (1 instanced mesh of capsules), the way to go, only while a route is assigned (arrow above the bus toward the terminus while free or the next stop while working, along the route when on it; circle on the road where to stop, red at the terminus, blue at stops; settings in `guide` of `passengers.json`), the run on the player's bus; the server's passengers read from the room state; `server-crowd.ts`: online, the server's waiting passengers as capsules (queued at the stop signs, or on the sidewalk when flagging the bus) |

The client runs the run on its own for now (no server room yet): to move to the server with M5.

## Test

`corepack pnpm dev:client`, then:

1. Free roam: no arrow, no circle, no run panel. Take a mission at the cooperative house (`client/src/coops/`).
2. The arrow points to the terminus; the panel top right says **free**. Stop next to the red sign: the status turns to **working** and people appear at the sign, then get on one by one.
3. Drive the loop (right turns), stopping at each blue sign: riders for that stop get off and stand next to the sign for a few seconds; the panel shows the next stop, who gets off there and who waits.
4. Back at the red sign everyone gets off. If the mission has more loops the next one starts at once; after the last, the arrow and panel go away (free roam).

Unit tests: `queue.test.ts`; the rules are tested in `shared/src/passengers/`. Sandbox: `pnpm --filter @taxibe/shared sandbox:passengers`.

## Sandbox: server passengers in 2D

`corepack pnpm dev:client`, then open `/src/passengers/sandbox/index.html`.

- **Offline** (default, no server needed): a scripted bus drives test line 0 Mena with the same simulation as the server. Orange dots wait; the bus label shows riders; the log lists boardings and arrivals.
- **Online:** needs the game server. Your blue dot is the bus (W/S or arrows to drive, A/D to turn). Stop next to orange passengers to pick them up, then drive towards their destination and stop when the label shows `stop!`.

Tests: `organisms/synced-passengers.test.ts` (nothing before joining, waiting passengers and bus loads from the synced state, nothing after going offline).
