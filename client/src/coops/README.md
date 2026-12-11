# Cooperatives (M17, client part)

The cooperative house of the generated city. The house is a city place (`layout.places.coopHouse`; the city level draws the circle at its door); when the bus stops in that circle, opens the house (join or leave a cooperative, take or cancel a mission). A mission assigns its line to the bus run (passengers module), counts the loops and brings back free roam after the last one. The rules are in `shared/src/coops/`. Design notes 1.21.

## Inputs and outputs

- **In:** `cityOpened` (the house door from `layout.places.coopHouse`, door radius and speed from `doors` in `city.json`), `vehicleTelemetry` (bus position and speed), the requests from the house panel (`coopJoinRequested`, `coopLeaveRequested`, `missionTakeRequested`, `missionCancelRequested`), `runFinished` (a loop ended), cooperatives from `shared/data/coops/` (bundled at build time), `shared/config/client/coops.json`.
- **Out:** `coopHouseChanged` (house view while stopped at the door, `null` when leaving), `missionChanged` (mission card), `runAssigned` (`{ variantId }` while a mission is held, `null` for free roam); the cooperative joined in localStorage (`storageKey`).
- **Shortcut:** membership lives in the browser and missions are checked on the client, until accounts and crews move them to the server (rule 16).

## Structure

| Level | Files |
| --- | --- |
| atoms | `coop-data.ts` (cooperatives bundled from `shared/data/coops/`) |
| module | `module.ts` (house entering, state, events) |

## Test

`corepack pnpm dev:client`, play offline, then:

1. The van starts a few meters before a yellow building with a yellow circle on the road. No arrow, no run panel.
2. Stop in the circle: the house panel opens. Click **Join** next to Kaoperativa Test; its missions appear.
3. Click **Take** on a mission: the mission card top right shows its title, text and `0/1` loops; an arrow appears and leads to the red terminus sign.
4. Stop at the terminus: the run starts. Drive the loop and stop at each blue sign, back to the terminus: the card says the mission is done, the arrow and run panel go away.
5. Back at the house: **Abandon** cancels a mission held, **Leave the cooperative** shows the list again. Reload the page: the cooperative joined is kept, the mission is not.

The rules are tested in `shared/src/coops/coops.test.ts`.
