# UI (M13)

HTML/CSS overlays on top of the game view. For now: the driving HUD (speed, vehicle name and top speed), touch controls on phones, keyboard help on PCs and the loading screen. All text comes from `shared/i18n/ui/` (Malagasy and French) and is set as plain text.

## Inputs and outputs

- **In:** `vehicleSpawned` and `vehicleTelemetry` events, asset loading progress, `shared/config/client/ui.json` (touch button sizes and margins, passed to CSS as variables).
- **Out:** `driveControl` events from the touch buttons. Phones are detected with `(pointer: coarse)`.

## Structure (Atomic Design)

| Level | Files |
|---|---|
| atoms | `element.ts`, `touch-button.ts` (multitouch, sliding from one button to another presses the new one) |
| molecules | `speedometer.ts`, `help-bar.ts` |
| organisms | `hud.ts`, `touch-controls.ts`, `loading-overlay.ts` |
| templates | `driving-hud.ts` (screen layout while driving) |

Styles: `ui.css`.

## Test

`corepack pnpm dev:client`. On a phone (or Chrome DevTools device mode), seven buttons appear: ◀ ▶ bottom left, brake and gas bottom right, handbrake above gas, camera and reset top right. Holding two at once (gas + steer) must work. No sandbox page yet.
