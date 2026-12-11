# Cooperatives (M17, shared part)

Membership and mission rules of the cooperatives (*kaoperativa*), their data schema, config and events. Pure and client-safe, so the server can run the same rules later. Design notes 1.21.

## Inputs and outputs

- **In:** cooperatives from `shared/data/coops/<id>.json` (`data.schema.ts`: id, name key, missions with id, line variant, loops, title and text keys); `shared/config/client/coops.json` (browser storage key; the house and its door are city places in `city.json`).
- **Out (`membership.ts`):** `createCoopState(memberOf)`, `joinCoop` (one cooperative at a time, a known one), `leaveCoop` (drops the mission), `takeMission` (one at a time, from the player's cooperative), `cancelMission`, `finishLoop` (`'none' | 'progress' | 'completed'`), `activeMission`, and the views `coopHouseView` (for the house panel) and `missionView` (for the mission card).
- **Events (`events.ts`):** `coopHouseChanged` (the house view while the bus stands at the door, `null` when it leaves), the requests `coopJoinRequested`, `coopLeaveRequested`, `missionTakeRequested`, `missionCancelRequested`, and `missionChanged` (the mission held, completed, or `null`).
- **Checks across files:** each id matches its file name; mission ids are unique across cooperatives.

## Test

`pnpm test` runs `coops.test.ts`: joining (one, known), taking missions (own cooperative, one at a time), counting loops to completion, cancel and leave, the house view, and the cross-file checks. `pnpm validate` checks the data files and translations.
