# Physics (shared, `@taxibe/shared/physics`)

The van's physics, run the same way by the client (offline driving, online prediction) and the server (authoritative driving, `server/src/driving/`). A separate entry point so code that does not drive never loads Rapier (WebAssembly, already in the client bundle for driving).

## What it does

- `rapier.ts`: `initPhysics()` (once, before any world), `createPhysicsWorld(cfg.physics)`.
- `vehicle-body.ts`: `createVehicleBody(world, spec, spawn, cfg)`: Rapier chassis + ray-cast wheels driven by the rules of `shared/src/vehicles/` (steering, powertrain, assists, anti-roll). `snapshot()` / `restore()` give and set its full motion (position, rotation, velocities, wheel angle); `reset(atSpawn)` puts it back on its wheels. Plain `{x, y, z}` math, no Three.js.
- `city-colliders.ts`: `addCityColliders(world, layout, groundThickness)`: the generated city's ground, blocks, parks, buildings and walls as boxes; parks are off-road.
- `vehicle-sim.ts`: what both sides do each game step: `controlsFromCommand` (wire input to pedals: throttle −1..1 becomes throttle or brake, steering flipped), `stepVehicles` (`physics.substeps` substeps), `createSelfReset` (fell off the world, or stuck on its roof), `spawnPose`, `behind`.
- `state-fields.ts`: a snapshot as the flat fields of networking's `PlayerState` (`writeStateFields`, `readStateFields`).
- `quat.ts`: small quaternion helpers.

## Inputs and outputs

- **In:** `shared/config/client/driving.json` (physics, controls, assists, reset), vehicle data `shared/data/vehicles/*.json`, a city layout from `generateGridCity`.
- **Out:** bodies and colliders in the given Rapier world; snapshots.

## Notes

- Same input, same state, same build: same result. The server and the client step with the same fixed step (1/30 s, 2 substeps). Rapier's internal contact state is not part of a snapshot, so a client restoring a snapshot can drift slightly after contacts; the server corrects it.

## Test

```
corepack pnpm --filter @taxibe/shared test     # physics/vehicle-body.test.ts: settles, drives, steers, reverses, resets, snapshot round trip, fall reset, input mapping
```
