# Passengers, shared part (M7)

Passenger NPCs: they appear along a line, wait at a stop or anywhere on the route (flagging the bus down), board a bus of their line that stops next to them, ask to get off near their destination, and get off when the bus stops there. Each one is **paid** or **unpaid**: everyone boards unpaid, and collecting fares is Crews' job (M8). Design: `docs/design-notes.md` 1.2 and 1.4.

The rules are pure and run the same on the server (authoritative), in the browser sandbox and in tests. All randomness comes from the seeded generator they're given (rule 12).

## Files

| File | What it does |
|---|---|
| `simulation.ts` | `createPassengerSimulation({ config, routes, rng })`: `step(dt, buses)` returns what happened (`spawned`, `boarded`, `stopRequested`, `alighted`, `gaveUp`); `markPaid(id)`; `ridersOf(busId)` |
| `route-path.ts` | `routePath(variant, origin)`: a line variant's driven route in game meters, with distances along it and where each stop is; `pointAlong(path, meters)` (wraps around) |
| `scripted-bus.ts` | A bus that drives a route by itself, stopping at stops, for people flagging it down and where riders ask. Sandbox and tests only |
| `state.ts` | `PassengerState`: what clients see, in the world room's `passengers` map (variant, position, phase, bus, paid, stop requested) |
| `events.ts` | Server events: `passengerBoarded`, `passengerStopRequested`, `passengerAlighted` (with `paid` and a reason), `passengerGaveUp`; command `passengerFarePaid` |
| `config.schema.ts`, `config.ts` | Config, `shared/config/client/passengers.json` |

## Rules

- **Appearing:** one passenger per line variant every `spawnEverySeconds`, up to `maxWaitingPerVariant` waiting. A share (`atStopShare`) waits at a stop, the others anywhere along the route. The destination is `minRideMeters` to `maxRideMeters` further along the route.
- **Boarding:** a bus of their variant, stopped (at most `stoppedSpeedMetersPerSecond`) within `boardRadiusMeters`, with room, for `boardSeconds`.
- **Getting off:** within `requestStopMeters` of the destination the rider asks to stop. They get off when the bus stops within `alightRadiusMeters` for `alightSeconds`. If the bus drives on past the destination, they get off at the next stop it makes (`missedStop`).
- **Leaving:** a waiting passenger gives up after `maxWaitSeconds`; riders of a bus that leaves the game are dropped (`busGone`).
- **Stand-in buses:** until driving (M4) and crews (M8) put real buses on the server, every player counts as a bus of `standInBus.variantId` with `standInBus.capacity` seats.

Game positions are meters around `client/lines.json` `worldOrigin` (x east, z north), converted from map coordinates with `toLocalMeters` (lines module).

## Tests

`passengers.test.ts`: map-to-meters conversion, route distances and wrapping, spawn rate and limit, reproducibility from the seed, boarding conditions (moving, wrong line, too far), capacity, stop request and getting off, missed stop, paid state, bus gone, giving up, and a scripted bus over ten minutes.

Server and client parts: `server/src/passengers/README.md`, `client/src/passengers/README.md`.
