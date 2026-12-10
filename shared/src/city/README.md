# City (M20, shared part)

Generates the **test city**: a simple square street grid to drive in until the real Tana generator (`tools/citygen/`) exists.

## Inputs and outputs

- **In:** `testCity` from `shared/config/client/city.json` (seed, grid size, block and street sizes, kerb, lots, floors, park share, lane marks, walls, colours).
- **Out:** `generateGridCity(config)` returns a `CityLayout`: the road ground, sidewalk blocks, parks (off-road), buildings, lane marks, edge walls (all as boxes standing on a height), and a spawn point on the right-hand lane of a street.

The function is pure and seeded per block (`seed/block/i/j`, rule 12): the same config always gives the same city, on the client, in tools or on the server. Drawing and physics are done by the driving module (`client/src/driving/organisms/city-level.ts`).

## Run

Open the client (`pnpm dev:client`): the test city is the default level. `?level=test-track` opens the Godot test track instead.

## Test

`pnpm test` runs `city.test.ts`: same seed gives the same city, another seed changes it, one block or park per grid cell, every building inside its block behind the sidewalk, the spawn on a street inside the walls.
