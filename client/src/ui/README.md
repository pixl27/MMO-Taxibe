# UI (M13)

HTML/CSS overlays on top of the game view. For now: the **gauge cluster** (bottom right, top centre on phones: rev counter with the vehicle's redline in red, speedometer sized to the vehicle, needles that lag a little like real ones, gear or R, trip distance; ported from "HTML5 Canvas Car Speedometer", MIT), the **minimap** (bottom left, bottom centre on phones: a rounded square turned with the bus, the city drawn once, the mission route, the cooperative house and garage in their colors, the objective stuck to the edge when far), the mission card (top right: the cooperative mission held, its text and loops done, or completed), the bus run panel (below it, only while a mission is held: free / working status, next stop, who gets off and who waits), the cooperative house panel (middle, while the bus stands at the house door: join a cooperative, take or cancel a mission, leave), the garage popup at its door (Enter or a tap goes in, behind a black fade) and the full-screen garage shop over the garage level (a bar of the sections this car has parts for, a carousel of parts or skins, the levels of the chosen part, the van's numbers as bars before and after, a button to buy the next level or fit the part, another to take it off; everything else is hidden meanwhile), the start box (name, a role choice when crews offer more than the driver, Play online / Play offline, shown once the vehicle is ready, unless a reloaded tab is taking its held seat back (Networking); it shows again if that fails; the name is kept in localStorage `connect.nameStorageKey`) with the connection status top left, the bus list (crews: a player without a seat picks a bus by driver name; a button top left leaves the seat), touch controls on phones, keyboard help on PCs and the loading screen. All text comes from `shared/i18n/ui/` (Malagasy and French) and is set as plain text.

## Inputs and outputs

- **In:** `vehicleSpawned`, `vehicleTelemetry`, `runChanged`, `runAssigned` (hides the run panel in free roam), `missionChanged`, `coopHouseChanged`, `garageDoorChanged` and `travelOffered` (popups), `garageChanged` (full-screen shop), `partsShopChanged`, `partRefused`, `playerVehicleTuned` (the speedometer dial follows the top speed), `cityOpened` and `objectiveChanged` (minimap) events, asset loading progress, `shared/config/client/ui.json` (touch button sizes and margins, passed to CSS as variables; gauge cluster and minimap sizes and colors).
- **Out:** `driveControl` events from the touch buttons, `coopJoinRequested`, `coopLeaveRequested`, `missionTakeRequested` and `missionCancelRequested` from the house panel, `skinSelectRequested` from the garage (it shows what `skinsOffered` and `skinApplied` say), `partRequested`, `garageEnterRequested`, `travelRequested`, `garageLeaveRequested`, `garageSectionShown` and `garageLook` (the garage camera), `connectRequested` from the start box, with `crew: { role }` when there was a choice (it shows `connectionStatusChanged`; a failed join brings the box back with the reason; roles come from `crewRoles()` of the crew module), `seatRequested` and `leaveSeatRequested` from the bus list (it shows `seatChoicesChanged`, `localCrewChanged`, `seatRefused`). Phones are detected with `(pointer: coarse)`.

## Structure (Atomic Design)

| Level | Files |
|---|---|
| atoms | `element.ts`, `touch-button.ts` (multitouch, sliding from one button to another presses the new one), `gauge.ts` (one dial of the gauge cluster), `carousel-math.ts`, `city-map-math.ts` (big map), `minimap-math.ts` (map turned with the bus, objective stuck to the edge) |
| molecules | `help-bar.ts`, `map-drawing.ts` (city, route and icons, shared by both maps), `carousel.ts` (cards chosen by wheel, swipe, tap or keys), `level-track.ts` (levels of a part), `door-popup.ts` ("Enter to go in" and the black fade), `stat-bars.ts` |
| organisms | `dashboard.ts`, `minimap.ts`, `city-map.ts` (the big map: `M` or the button on the minimap), `mission-card.ts`, `coop-house.ts`, `run-panel.ts`, `garage-door.ts` (popup and fade), `travel-door.ts` (the same for the speed road circles), `garage-screen.ts`, `connect-panel.ts`, `bus-list.ts`, `touch-controls.ts`, `loading-overlay.ts` |
| templates | `driving-hud.ts` (screen layout while driving) |

Styles: `ui.css`.

## Test

`corepack pnpm dev:client`. On a phone (or Chrome DevTools device mode), seven buttons appear: ◀ ▶ bottom left, brake and gas bottom right, handbrake above gas, camera and reset top right. Holding two at once (gas + steer) must work. No sandbox page yet.
