# Passengers (M7, shared part)

Two rule sets, side by side until the bus run moves to the server (design notes 1.4):

- **Bus run** (`run.ts`, below): the test city's route, run by the client for now.
- **Passenger NPCs** (`simulation.ts`, further down): the server's passengers in the world room, synced to every player.

Both read `shared/config/client/passengers.json`: `run`, `visuals`, `guide` for the bus run, `npcs` for the NPCs.

## Bus run

The rules of a **bus run**: the bus is free until the run is accepted at the terminus (the client does it when a cooperative mission assigned the route and the bus stops there), then it is working; people wait at the stops, each knows the stop where they get off, they get on and off while the bus stands at a stop, and the run ends back at the terminus.

### Inputs and outputs

- **In:** a `RunRoute` (stops in driving order, terminus first, as `[x, z]` points; the test city's `layout.route` fits), the bus position and speed (`BusSample`), and `run` from `shared/config/client/passengers.json` (seed, bus cap, stop radius and speed, seconds per person getting on or off, people per stop).
- **Out:** `RunState` and the `RunEvent`s of each step (`started`, `boarded`, `alighted`, `missed`, `finished`); `runView()` for the HUD (status, next stop, who gets off there, who waits, riders / cap).
- **Events (`events.ts`):** `runAssigned` (a route to drive, from a cooperative mission, or `null`: free roam), `runChanged` (the `RunView`, sent when it changes), `runFinished` (a loop ended at the terminus).

### Rules (`run.ts`)

- **Accept:** only when the bus is free and stands (≤ `stopSpeedKmh`) within `stopRadius` of the terminus. The bus becomes **working**.
- **People:** at the start of a run, `waitingPerStop` people per stop, each with a later stop to get off (the terminus at the end of the loop included). Seeded from `seed`, the route id and the run number (rule 12).
- **At a stop:** the bus must stand still near it. Riders for this stop get off first (one per `alightSeconds`), then the people waiting there get on (one per `boardSeconds`) while riders < `busCap`. Riders whose stop the bus skipped get off at the next stop it stands at; people at a skipped stop miss the bus.
- **End:** back at the terminus (after leaving it) everyone gets off, the run ends and the bus is free again.

Pure functions over a plain state object, so the server room reuses them when runs move to the server (M5, rule 16). Not yet: flag-down between stops, fares and the receveur (M8).

### Sandbox and tests

```
pnpm --filter @taxibe/shared sandbox:passengers
pnpm --filter @taxibe/shared test
```

The sandbox drives a fake bus to every stop of the test city's route and prints who gets on and off where. `passengers.test.ts` covers the offer, seeding, boarding speed, the bus cap, drops at the right stop, skipped stops, the end of the run and the HUD view.

## Passenger NPCs (server)

Passenger NPCs: they appear along a line, wait at a stop or anywhere on the route (flagging the bus down), board a bus of their line that stops next to them, ask to get off near their destination, and get off when the bus stops there. Each one is **paid** or **unpaid**: everyone boards unpaid, and collecting fares is Crews' job (M8). Design: `docs/design-notes.md` 1.2 and 1.4.

The rules are pure and run the same on the server (authoritative), in the browser sandbox and in tests. All randomness comes from the seeded generator they're given (rule 12).

### Files

| File | What it does |
|---|---|
| `simulation.ts` | `createPassengerSimulation({ config, routes, rng })` (a rider takes the lowest free place number of their bus when boarding: where the receveur sees them, M30): `step(dt, buses)` returns what happened (`spawned`, `boarded`, `stopRequested`, `alighted`, `gaveUp`); `markPaid(id)`; `ridersOf(busId)`; `emptyBus(busId)`: every rider off at once (`alighted`, reason `busEmptied`); a bus with `boarding: false` takes no new riders; `setServiceOpen(open)`: at night waiting passengers go home (`gaveUp`, reason `serviceClosed`), nobody appears or boards, riders still get off |
| `route-path.ts` | `routePath(variant, origin)`: a line variant's driven route in game meters, with distances along it and where each stop is; `routePathFromLoop(cityRoute)`: the same for the generated city's bus loop (id = route id); `pointAlong(path, meters)` (wraps around) |
| `scripted-bus.ts` | A bus that drives a route by itself, stopping at stops, for people flagging it down and where riders ask. Sandbox and tests only |
| `state.ts` | `PassengerState`: what clients see, in the world room's `passengers` map (variant, position, phase, bus, place in the bus, paid, stop requested) |
| `events.ts` | Also the server events: `passengerBoarded`, `passengerStopRequested`, `passengerAlighted` (with `paid` and a reason), `passengerGaveUp`; command `passengerFarePaid` |
| `config.schema.ts`, `config.ts` | Config, `npcs` section of `shared/config/client/passengers.json` |

### Rules

- **Appearing:** one passenger per line variant every `spawnEverySeconds`, up to `maxWaitingPerVariant` waiting. A share (`atStopShare`) waits at a stop, the others anywhere along the route. The destination is `minRideMeters` to `maxRideMeters` further along the route.
- **Boarding:** a bus of their variant, stopped (at most `stoppedSpeedMetersPerSecond`) within `boardRadiusMeters`, with room, for `boardSeconds`.
- **Getting off:** within `requestStopMeters` of the destination the rider asks to stop. They get off when the bus stops within `alightRadiusMeters` for `alightSeconds`. If the bus drives on past the destination, they get off at the next stop it makes (`missedStop`).
- **Leaving:** a waiting passenger gives up after `maxWaitSeconds`; riders of a bus that leaves the game are dropped (`busGone`). When Crews empty a bus (`busEmptied` command, design notes 1.6), every rider gets off (`busEmptied`) and those who paid are refunded (`passengerRefunded`).
- **Stand-in buses:** until crews (M8) put real buses on the server, every player (their van, moved by `server/src/driving/`) counts as a bus that carries as many riders as its vehicle's interior has places (`shared/data/vehicle-interiors/`; `npcs.standInBus.capacity` only for a vehicle without an interior), serving the test city's bus loop when `npcs.standInBus.testCityRoute` is on (the game), otherwise line variant `npcs.standInBus.variantId` (tests, 2D sandbox).

Game positions are meters around `client/lines.json` `worldOrigin` (x east, z north), converted from map coordinates with `toLocalMeters` (lines module).

### Tests

`simulation.test.ts`: map-to-meters conversion, route distances and wrapping, spawn rate and limit, reproducibility from the seed, boarding conditions (moving, wrong line, too far), capacity, place numbers, stop request and getting off, missed stop, paid state, bus gone, giving up, and a scripted bus over ten minutes.

Server and client parts: `server/src/passengers/README.md`, `client/src/passengers/README.md`.
