# Driving (M4, client part)

Opens a level and runs the player's vehicle. Levels: the generated **test city** (default) and the Godot **test track**; `?level=test-track` (or `?level=test-city`) in the page URL picks one, otherwise `defaultLevel` in `driving.json`. The vehicle runs on Rapier physics (ray-cast wheels), arcade assists, keyboard and touch input, chase, cab and far cameras. Port of the Godot driving prototype (`Driving/driving_level.gd`, `car.gd`); the city maps of that prototype are not ported.

## Inputs and outputs

- **In:** `shared/config/client/driving.json` (default level, test track, physics, keys, controls, assists, gearbox, squeal, hits, camera), vehicle data `shared/data/vehicles/*.json`, the test city layout from `generateGridCity` (`shared/src/city/`, config `shared/config/client/city.json`), models in `client/public/models/driving/`, `driveControl` events (touch buttons from the UI), `playersRendered` (online: the predicted local pose and the other players).
- **Out (events, in `@taxibe/shared`):** `vehicleSpawned` once the vehicle is on the road, `vehicleTelemetry` every frame while driving (speed, gear, rpm, load, squeal, ground, position), `playerLocated` every frame (where the player is for the maps: their van, or the bus they ride in), `ridingChanged` when the player starts or stops riding in someone's bus, `vehicleImpact` on hits, `cityOpened` with the city layout when the test city opens. `playerVehicle()` in `index.ts` gives the visible vehicle and its data (for liveries, M19), valid from `vehicleSpawned` until the level closes; `otherVehicle(sessionId)` gives another player's visible van (liveries paint it, the garage shows a crew's bus).

- **Out, online:** `localVehicleOffered` (test city only: the van as a `PredictedVehicle` for Networking), `moveIntentChanged` every step while Networking drives it.

The rules themselves (steering, pedals, gearbox, assists, squeal) are pure functions in `shared/src/vehicles/`, and the physics (Rapier world, vehicle body, city colliders, substeps, self-reset) is in `@taxibe/shared/physics`, so the server runs the very same van (`server/src/driving/`).

**Online** (after Play online in the start box): Networking steps the van with each input and corrects it from the server, so the scene stops stepping it; it sends the input instead, places the van at the predicted pose each frame, and draws the other players' vans (`organisms/remote-vehicles.ts`: painted by liveries in their driver's skin, still wheels, and the player's name above the roof: `atoms/name-tag.ts`, a canvas-texture sprite with the same size on screen at any distance, hidden by buildings and past `nameTags.maxDistance`, dimmed while the player is disconnected; values in `driving.json` `nameTags`). Gearbox, squeal and hits run on live steps only, not while replaying after a correction. Leaving the room hands the van back to the scene where it is.

**Riding** (online, the local player has no vehicle of their own, e.g. a receveur): the scene hides its van, stops stepping it and stops placing the camera (the role's module does it); it still draws every vehicle, the bus they ride in included, and ignores its own mouse look. It emits `ridingChanged` and, each frame, `playerLocated` with the bus's pose (the maps follow it). Riders are not drawn as vans. `createChaseCamera` and `attachLook` are exported for modules that follow a vehicle they don't drive (the receveur's outside view).

## Structure (Atomic Design)

| Level | Files | Job |
|---|---|---|
| atoms | `keyboard.ts`, `trimesh.ts`, `box-mesh.ts`, `vehicle-data.ts`, `model.ts`, `asset-url.ts`, `player-vehicle.ts`, `other-vehicles.ts`, `name-tag.ts`, `speed-feel.ts` (what speed does to the camera) | One small job each |
| molecules | `drive-input.ts`, `keyboard-source.ts`, `look-input.ts`, `wheel-visual.ts` | Input merging, mouse and finger look, one wheel |
| organisms | `level.ts`, `city-level.ts`, `vehicle.ts`, `remote-vehicles.ts`, `chase-camera.ts`, `travel.ts` | Drivable level (from a model, or from a city layout), full vehicle, other players' vehicles, camera, circles to the speed road and back |
| templates | `driving-scene.ts` | How a driving scene is assembled (no concrete content; the page passes a level builder) |
| pages | `test-city.ts`, `test-track.ts`, `page-context.ts` | The template with real content: level, vehicle, spawn |

## Notes

- **Speed road:** stopped in one of the city's portals, `travel.ts` emits `travelOffered`; on `travelRequested` it places the van (offline) or asks the server (online).
- The camera's view widens and shakes slightly with speed (`camera.speedFeel`); off with the system's reduced motion setting. Call `release()` on a chase camera before placing the camera another way.
- Physics runs `physics.substeps` (2) substeps per game step: at the 30 Hz loop that is 60 Hz, the rate the Godot values (brakes, suspension) were tuned for. Ray-cast vehicle brakes are impulses per step, so changing the rate changes brake strength.
- The test city is drawn as four meshes (ground, blocks and walls, buildings, lane marks: a handful of draw calls) with one box collider per block, park, building and wall; parks count as off-road.
- Every mesh of a model level gets an exact triangle collider. Meshes whose name starts with an `offroadMeshPrefixes` entry count as dirt (less squeal).
- Handling follows Vehicle Fundamentals (credited in `docs/credits.md`): springs sink to half their travel at rest (Rapier spring force = stiffness × mass × compression, so stiffness = g / (2 × travel)), damping ratio = damping / √stiffness (0.4 compressing, 0.54 extending), road-tyre grip (about 1.1), and front and rear anti-roll bars (`antiRollForces`, applied at each contact point after `updateVehicle`).
- The stability assist only acts in the air (to land on the wheels); on the ground, roll and pitch come from the suspension. The yaw assist never asks for a turn rate above grip × g / speed, so full steering at speed understeers instead of spinning.
- Rapier applies the tyre side force at the centre of mass height (Godot's roll influence has no equivalent), so body roll in turns stays small; the anti-roll bars mostly act on bumps and kerbs. Their load shift does not change Rapier's grip limit.

## Test

```
corepack pnpm --filter @taxibe/shared test     # vehicle physics in Node: settles, drives, steers left, reverses, resets, snapshots
corepack pnpm dev:client
```

In the game: W/S gas and brake (brake reverses once stopped), A/D steer, Space handbrake (drift), R reset, C camera, mouse to look (click to capture, Esc to free), wheel to zoom, middle click to recenter. No separate sandbox page yet; `shared/src/physics/vehicle-body.test.ts` runs the vehicle alone on flat ground. Online: start the server too (`corepack pnpm --filter @taxibe/server start`), Play online in two tabs.
