# Passengers (M7, shared part)

The rules of a **bus run**: the bus is free until the crew accepts the route at the terminus, then it is working; people wait at the stops, each knows the stop where they get off, they get on and off while the bus stands at a stop, and the run ends back at the terminus.

## Inputs and outputs

- **In:** a `RunRoute` (stops in driving order, terminus first, as `[x, z]` points; the test city's `layout.route` fits), the bus position and speed (`BusSample`), and `run` from `shared/config/client/passengers.json` (seed, bus cap, stop radius and speed, seconds per person getting on or off, people per stop, accept keys).
- **Out:** `RunState` and the `RunEvent`s of each step (`started`, `boarded`, `alighted`, `missed`, `finished`); `runView()` for the HUD (status, offer at the terminus, next stop, who gets off there, who waits, riders / cap).
- **Events (`events.ts`):** `runAcceptRequested` (UI button or key asks to accept), `runChanged` (the `RunView`, sent when it changes).

## Rules (`run.ts`)

- **Accept:** only when the bus is free and stands (≤ `stopSpeedKmh`) within `stopRadius` of the terminus. The bus becomes **working**.
- **People:** at the start of a run, `waitingPerStop` people per stop, each with a later stop to get off (the terminus at the end of the loop included). Seeded from `seed`, the route id and the run number (rule 12).
- **At a stop:** the bus must stand still near it. Riders for this stop get off first (one per `alightSeconds`), then the people waiting there get on (one per `boardSeconds`) while riders < `busCap`. Riders whose stop the bus skipped get off at the next stop it stands at; people at a skipped stop miss the bus.
- **End:** back at the terminus (after leaving it) everyone gets off, the run ends and the bus is free again.

Pure functions over a plain state object, so the server room reuses them when runs move to the server (M5, rule 16). Not yet: flag-down between stops, fares and the receveur (M8).

## Sandbox and tests

```
pnpm --filter @taxibe/shared sandbox:passengers
pnpm --filter @taxibe/shared test
```

The sandbox drives a fake bus to every stop of the test city's route and prints who gets on and off where. `passengers.test.ts` covers the offer, seeding, boarding speed, the bus cap, drops at the right stop, skipped stops, the end of the run and the HUD view.
