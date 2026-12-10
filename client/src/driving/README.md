# Driving (M4, client part)

Opens a level and runs the player's vehicle. Levels: the generated **test city** (default) and the Godot **test track**; `?level=test-track` (or `?level=test-city`) in the page URL picks one, otherwise `defaultLevel` in `driving.json`. The vehicle runs on Rapier physics (ray-cast wheels), arcade assists, keyboard and touch input, chase, cab and far cameras. Port of the Godot driving prototype (`Driving/driving_level.gd`, `car.gd`); the city maps of that prototype are not ported.

## Inputs and outputs

- **In:** `shared/config/client/driving.json` (default level, test track, physics, keys, controls, assists, gearbox, squeal, hits, camera), vehicle data `shared/data/vehicles/*.json`, the test city layout from `generateGridCity` (`shared/src/city/`, config `shared/config/client/city.json`), models in `client/public/models/driving/`, `driveControl` events (touch buttons from the UI).
- **Out (events, in `@taxibe/shared`):** `vehicleSpawned` once the vehicle is on the road, `vehicleTelemetry` every frame (speed, gear, rpm, load, squeal, ground, position), `vehicleImpact` on hits, `cityOpened` with the city layout when the test city opens. `playerVehicle()` in `index.ts` gives the visible vehicle and its data (for liveries, M19), valid from `vehicleSpawned` until the level closes.

The rules themselves (steering, pedals, gearbox, assists, squeal) are pure functions in `shared/src/vehicles/`, so the server can run the same rules later.

## Structure (Atomic Design)

| Level | Files | Job |
|---|---|---|
| atoms | `physics.ts`, `keyboard.ts`, `trimesh.ts`, `box-mesh.ts`, `vehicle-data.ts`, `model.ts`, `asset-url.ts`, `player-vehicle.ts` | One small job each |
| molecules | `drive-input.ts`, `keyboard-source.ts`, `look-input.ts`, `vehicle-body.ts`, `wheel-visual.ts` | Input merging, mouse and finger look, physics-only vehicle, one wheel |
| organisms | `level.ts`, `city-level.ts`, `vehicle.ts`, `chase-camera.ts` | Drivable level (from a model, or from a city layout), full vehicle, camera |
| templates | `driving-scene.ts` | How a driving scene is assembled (no concrete content; the page passes a level builder) |
| pages | `test-city.ts`, `test-track.ts`, `page-context.ts` | The template with real content: level, vehicle, spawn |

## Notes

- Physics runs `physics.substeps` (2) substeps per game step: at the 30 Hz loop that is 60 Hz, the rate the Godot values (brakes, suspension) were tuned for. Ray-cast vehicle brakes are impulses per step, so changing the rate changes brake strength.
- The test city is drawn as four meshes (ground, blocks and walls, buildings, lane marks: a handful of draw calls) with one box collider per block, park, building and wall; parks count as off-road.
- Every mesh of a model level gets an exact triangle collider. Meshes whose name starts with an `offroadMeshPrefixes` entry count as dirt (less squeal).
- Handling follows Vehicle Fundamentals (credited in `docs/credits.md`): springs sink to half their travel at rest (Rapier spring force = stiffness × mass × compression, so stiffness = g / (2 × travel)), damping ratio = damping / √stiffness (0.4 compressing, 0.54 extending), road-tyre grip (about 1.1), and front and rear anti-roll bars (`antiRollForces`, applied at each contact point after `updateVehicle`).
- The stability assist only acts in the air (to land on the wheels); on the ground, roll and pitch come from the suspension. The yaw assist never asks for a turn rate above grip × g / speed, so full steering at speed understeers instead of spinning.
- Rapier applies the tyre side force at the centre of mass height (Godot's roll influence has no equivalent), so body roll in turns stays small; the anti-roll bars mostly act on bumps and kerbs. Their load shift does not change Rapier's grip limit.

## Test

```
corepack pnpm --filter @taxibe/client test     # vehicle physics in Node: settles, drives, steers left, reverses, resets
corepack pnpm dev:client
```

In the game: W/S gas and brake (brake reverses once stopped), A/D steer, Space handbrake (drift), R reset, C camera, mouse to look (click to capture, Esc to free), wheel to zoom, middle click to recenter. No separate sandbox page yet; `molecules/vehicle-body.test.ts` runs the vehicle alone on flat ground.
