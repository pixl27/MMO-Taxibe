# Passengers (M7, client part)

Runs the bus route in the test city: stop signs, people waiting and getting off, and the free / working status of the bus. It also reports the passengers the server syncs into the world room (`organisms/synced-passengers.ts`), and draws every rider inside their bus, on their seat or standing place from the vehicle's interior data, for every player, in a stand-in cabin (seats and floor from the same data) until interior art exists (`organisms/synced-riders.ts`). The rules come from `shared/src/passengers/`.

## Inputs and outputs

- **In:** `cityOpened` (the city layout and its route, sent by driving), `vehicleTelemetry` (bus position and speed), `runAssigned` (a route to drive, from a cooperative mission, or `null` for free roam), `shared/config/client/passengers.json`, the sidewalk height from `city.json`.
- **In (server passengers):** `roomJoined` (Networking: the room's synced state, `passengers` and crews' `buses`), `connectionStatusChanged`, `playersRendered` (each bus's pose is its driver's), interiors `shared/data/vehicle-interiors/` and vehicle data (ground under the body), `riders` of `passengers.json` (figure sizes, paid / unpaid colors), `cabin` (seat sizes, colors, glow).
- **Out:** `runChanged` when the run view changes while assigned (status, next stop, riders); `runFinished` at the end of each loop; meshes in the render scene; `passengersRendered` every frame while in a room: the waiting passengers (id, variant, position) and, per bus, riders, unpaid riders and whether someone asked to stop (objects reused between frames). Riders are drawn in every bus (one instanced mesh); other modules reach them through `index.ts`: `pickRider(ray, busId)` (the rider of that bus under a ray) and `outlineRider(passengerId, color, thickness)` (the receveur's aim). `vehicleInterior`, `vehicleGround`, `busPointToWorld` and `busRotation` are exported for the receveur too. Online, the server crowd draws the waiting ones in the city, the run spawns no people of its own (`waitingPerStop [0, 0]`) and the run panel shows this player's riders from the room state.

## Structure (Atomic Design)

| Level | Files | Job |
|---|---|---|
| atoms | `queue.ts`, `sidewalk.ts`, `interiors.ts`, `bus-frame.ts`, `drawn-riders.ts` | Where each person stands at a stop; a route point moved onto the sidewalk beside it; bundled vehicle interiors and ground heights; a bus's body frame to the world; the riders drawing other modules pick and outline |
| molecules | `rider-places.ts`, `cabin-seats.ts` | Where every rider is drawn: their place in fill order (seats first) gives a spot of their bus's interior; where each seat of the stand-in cabin goes (cushion top at the seat place, base down to the floor); pure, tested |
| organisms | `stop-signs.ts`, `crowd.ts`, `guide.ts`, `bus-run.ts`, `synced-passengers.ts` | Signs (2 instanced meshes, terminus in red), people (1 instanced mesh of capsules), the way to go, only while a route is assigned (arrow above the bus toward the terminus while free or the next stop while working, along the route when on it; circle on the road where to stop, red at the terminus, blue at stops; settings in `guide` of `passengers.json`), the run on the player's bus; the server's passengers read from the room state; `bus-riders.ts` + `synced-riders.ts`: every rider of every bus as one unlit instanced mesh of capsules, coloured paid / unpaid (the colour buffer is created up front, because the WebGPU renderer builds the material once and would draw every rider white otherwise; the pick bounds are worked out again after the riders move, since three.js computes them only once), with an optional outline (an inside-out copy); `bus-cabins.ts`: every bus's stand-in cabin, one instanced mesh for all seats (cushion and backrest), one for their bases and one floor mesh per vehicle type (lit, with a little emissive glow so it reads in a dark van); `server-crowd.ts`: online, the server's waiting passengers as capsules (queued at the stop signs, or on the sidewalk when flagging the bus) |

The client runs the run on its own for now (no server room yet): to move to the server with M5.

## Test

`corepack pnpm dev:client`, then:

1. Free roam: no arrow, no circle, no run panel. Take a mission at the cooperative house (`client/src/coops/`).
2. The arrow points to the terminus; the panel top right says **free**. Stop next to the red sign: the status turns to **working** and people appear at the sign, then get on one by one.
3. Drive the loop (right turns), stopping at each blue sign: riders for that stop get off and stand next to the sign for a few seconds; the panel shows the next stop, who gets off there and who waits.
4. Back at the red sign everyone gets off. If the mission has more loops the next one starts at once; after the last, the arrow and panel go away (free roam).

Riders: join online as driver and stop at the terminus; the people who board appear inside the van on the seats (blue: unpaid, green: paid), filling seats first, then the standing places; seen through the windows from the outside camera, and by every other player. Unit tests: `queue.test.ts`, `rider-places.test.ts`, `bus-riders.test.ts`, `cabin-seats.test.ts`, `bus-cabins.test.ts`; the cabin can be seen in the receveur sandbox (`launch-receveur-sandbox.bat`); the rules are tested in `shared/src/passengers/`. Sandbox: `pnpm --filter @taxibe/shared sandbox:passengers`.

## Sandbox: server passengers in 2D

`corepack pnpm dev:client`, then open `/src/passengers/sandbox/index.html`.

- **Offline** (default, no server needed): a scripted bus drives test line 0 Mena with the same simulation as the server. Orange dots wait; the bus label shows riders; the log lists boardings and arrivals.
- **Online:** needs the game server. Your blue dot is the bus (W/S or arrows to drive, A/D to turn). Stop next to orange passengers to pick them up, then drive towards their destination and stop when the label shows `stop!`.

Tests: `organisms/synced-passengers.test.ts` (nothing before joining, waiting passengers and bus loads from the synced state, nothing after going offline).
