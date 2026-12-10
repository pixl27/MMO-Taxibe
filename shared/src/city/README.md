# City (M20, shared part)

Generates the **test city**: a simple square street grid to drive in until the real Tana generator (`tools/citygen/`) exists.

## Inputs and outputs

- **In:** `testCity` from `shared/config/client/city.json` (seed, grid size, block and street sizes, kerb, lots, floors, park share, lane marks, walls, colours, and the bus route: blocks inside the loop, number of stops, sign inset, spawn distance).
- **Out:** `generateGridCity(config)` returns a `CityLayout`: the road ground, sidewalk blocks, parks (off-road), buildings, lane marks, edge walls (all as boxes standing on a height), a bus **route** (`CityRoute`: a loop around a seeded rectangle of blocks, driven with right turns only, with stops mid-block on the right-hand kerb, stop 0 the terminus; `route-loop.ts`), and a spawn point on the lane a little before the terminus. `routeGuide(path, bus, target, options)` (`route-guide.ts`) gives the point to head for: ahead along the loop in the driving direction when the bus is on it, straight at the target otherwise.

The function is pure and seeded per block (`seed/block/i/j`) and for the route (`seed/route`, rule 12): the same config always gives the same city, on the client, in tools or on the server. Drawing and physics are done by the driving module (`client/src/driving/organisms/city-level.ts`), which sends `cityOpened` (`events.ts`) with the layout; passengers (M7) run the route from it.

## Run

Open the client (`pnpm dev:client`): the test city is the default level. `?level=test-track` opens the Godot test track instead.

## Test

`pnpm test` runs `city.test.ts`: same seed gives the same city, another seed changes it, one block or park per grid cell, every building inside its block behind the sidewalk, the spawn on a street inside the walls; the route has the configured stops, terminus first, on the lane of the loop with signs on a sidewalk, in driving order, the spawn before the terminus facing it, and too many stops are refused.
