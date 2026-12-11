# Day cycle, server part (M9)

One world clock per server process: a 1-hour game day (50 minutes of service, 10 of night, `client/time.json`). Design notes 1.5.

## Files

| File | What it does |
|---|---|
| `world-clock.ts` | `createWorldClock(config, now)`: real seconds since day 1 started, and the `readClock` reading. The time source is injectable (tests fast-forward) |
| `phase-announcer.ts` | `createPhaseAnnouncer(announce)`: each `check(reading)` announces every phase reached since the last one, in order, so a jump never skips a night |
| `module.ts` | Checks the clock once a second and emits `dayPhaseChanged`; syncs `clock.worldSeconds` (whole seconds) into every world room |

## Inputs and outputs

- **In:** `client/time.json`; options `now` and `onClock` (tests, sandboxes).
- **Out:** `dayPhaseChanged { day, phase }` (Passengers close at night, Economy settles); the `clock` field of the world room state.

The clock starts at day 1, 05:00 when the server starts (a restart begins a new day 1). A shared, persistent world time comes with the database.

## Tests

`time.test.ts`: the clock counts from its start; phases are announced once each, and all of them after a jump.
