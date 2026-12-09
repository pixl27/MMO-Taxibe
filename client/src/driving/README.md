# Driving (M4, client part)

Opens the test track and runs the player's vehicle: Rapier physics (ray-cast wheels), arcade assists, keyboard and touch input, chase, cab and far cameras. Port of the Godot driving prototype (`Driving/driving_level.gd`, `car.gd`); the city maps of that prototype are not ported.

## Inputs and outputs

- **In:** `shared/config/client/driving.json` (test track, physics, keys, controls, assists, gearbox, squeal, hits, camera), vehicle data `shared/data/vehicles/*.json`, models in `client/public/models/driving/`, `driveControl` events (touch buttons from the UI).
- **Out (events, in `@taxibe/shared`):** `vehicleSpawned` once the vehicle is on the road, `vehicleTelemetry` every frame (speed, gear, rpm, load, squeal, ground), `vehicleImpact` on hits.

The rules themselves (steering, pedals, gearbox, assists, squeal) are pure functions in `shared/src/vehicles/`, so the server can run the same rules later.

## Structure (Atomic Design)

| Level | Files | Job |
|---|---|---|
| atoms | `physics.ts`, `keyboard.ts`, `trimesh.ts`, `vehicle-data.ts`, `model.ts`, `asset-url.ts` | One small job each |
| molecules | `drive-input.ts`, `keyboard-source.ts`, `look-input.ts`, `vehicle-body.ts`, `wheel-visual.ts` | Input merging, mouse and finger look, physics-only vehicle, one wheel |
| organisms | `level.ts`, `vehicle.ts`, `chase-camera.ts` | Drivable level, full vehicle, camera |
| templates | `driving-scene.ts` | How a driving scene is assembled (no concrete content) |
| pages | `test-track.ts` | The template with real content: level, vehicle, spawn |

## Notes

- Physics runs `physics.substeps` (2) substeps per game step: at the 30 Hz loop that is 60 Hz, the rate the Godot values (brakes, suspension) were tuned for. Ray-cast vehicle brakes are impulses per step, so changing the rate changes brake strength.
- Every level mesh gets an exact triangle collider. Meshes whose name starts with an `offroadMeshPrefixes` entry count as dirt (less squeal).
- Godot's per-wheel roll influence has no Rapier equivalent; body roll is held by the stability assist.

## Test

```
corepack pnpm --filter @taxibe/client test     # vehicle physics in Node: settles, drives, steers left, reverses, resets
corepack pnpm dev:client
```

In the game: W/S gas and brake (brake reverses once stopped), A/D steer, Space handbrake (drift), R reset, C camera, mouse to look (click to capture, Esc to free), wheel to zoom, middle click to recenter. No separate sandbox page yet; `molecules/vehicle-body.test.ts` runs the vehicle alone on flat ground.
