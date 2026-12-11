# UI (M13)

HTML/CSS overlays on top of the game view. For now: the driving HUD (speed, vehicle name and top speed), the bus run panel (free / working status, route offer with an accept button at the terminus, next stop, who gets off and who waits), the garage (skin list with paint swatches, top left, key `G`), the start box (name, a role choice when crews offer more than the driver, Play online / Play offline, shown once the vehicle is ready, unless a reloaded tab is taking its held seat back (Networking); it shows again if that fails; the name is kept in localStorage `connect.nameStorageKey`) with the connection status top left, the bus list (crews: a player without a seat picks a bus by driver name; a button top left leaves the seat), touch controls on phones, keyboard help on PCs and the loading screen. All text comes from `shared/i18n/ui/` (Malagasy and French) and is set as plain text.

## Inputs and outputs

- **In:** `vehicleSpawned`, `vehicleTelemetry` and `runChanged` events, asset loading progress, `shared/config/client/ui.json` (touch button sizes and margins, passed to CSS as variables).
- **Out:** `driveControl` events from the touch buttons, `runAcceptRequested` from the run panel button, `garageOpened` and `skinSelectRequested` from the garage (it shows what `skinsOffered` and `skinApplied` say), `connectRequested` from the start box, with `crew: { role }` when there was a choice (it shows `connectionStatusChanged`; a failed join brings the box back with the reason; roles come from `crewRoles()` of the crew module), `seatRequested` and `leaveSeatRequested` from the bus list (it shows `seatChoicesChanged`, `localCrewChanged`, `seatRefused`). Garage keys: `garage.toggleKeys` in `ui.json`. Phones are detected with `(pointer: coarse)`.

## Structure (Atomic Design)

| Level | Files |
|---|---|
| atoms | `element.ts`, `touch-button.ts` (multitouch, sliding from one button to another presses the new one) |
| molecules | `speedometer.ts`, `help-bar.ts` |
| organisms | `hud.ts`, `run-panel.ts`, `garage-panel.ts`, `connect-panel.ts`, `bus-list.ts`, `touch-controls.ts`, `loading-overlay.ts` |
| templates | `driving-hud.ts` (screen layout while driving) |

Styles: `ui.css`.

## Test

`corepack pnpm dev:client`. On a phone (or Chrome DevTools device mode), seven buttons appear: ◀ ▶ bottom left, brake and gas bottom right, handbrake above gas, camera and reset top right. Holding two at once (gas + steer) must work. No sandbox page yet.
