# Passengers (M7, client part)

Runs the bus route in the test city: stop signs, people waiting and getting off, and the free / working status of the bus. The rules come from `shared/src/passengers/`.

## Inputs and outputs

- **In:** `cityOpened` (the city layout and its route, sent by driving), `vehicleTelemetry` (bus position and speed), `runAcceptRequested` (UI button) and the accept keys (`run.acceptKeys`, `E` by default), `shared/config/client/passengers.json`, the sidewalk height from `city.json`.
- **Out:** `runChanged` when the run view changes (status, offer, next stop, riders); meshes in the render scene.

## Structure (Atomic Design)

| Level | Files | Job |
|---|---|---|
| atoms | `queue.ts` | Where each person stands at a stop |
| organisms | `stop-signs.ts`, `crowd.ts`, `guide.ts`, `bus-run.ts` | Signs (2 instanced meshes, terminus in red), people (1 instanced mesh of capsules), the way to go (arrow above the bus toward the terminus while free or the next stop while working, along the route when on it; circle on the road where to stop, red at the terminus, blue at stops; settings in `guide` of `passengers.json`), the run on the player's bus |

The client runs the run on its own for now (no server room yet): to move to the server with M5.

## Test

`corepack pnpm dev:client`, then:

1. The panel top right says **free** and asks to stop at the red sign of the terminus, a few meters ahead.
2. Stop next to the red sign: the panel offers the route; press `E` or the button. The status turns to **working** and people appear at the sign, then get on one by one.
3. Drive the loop (right turns), stopping at each blue sign: riders for that stop get off and stand next to the sign for a few seconds; the panel shows the next stop, who gets off there and who waits.
4. Back at the red sign everyone gets off and the bus is free again.

Unit tests: `queue.test.ts`; the rules are tested in `shared/src/passengers/`. Sandbox: `pnpm --filter @taxibe/shared sandbox:passengers`.
