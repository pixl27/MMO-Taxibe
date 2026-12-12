# Driving, server part (M4)

Players drive real vans in the world room. The server is the authority (rule 16): clients send only pedals and steering; the van's state goes back to every client.

## What it does

`module.ts` builds the generated test city from the same seed as the client (`city.json` `testCity`), loads the vehicle (`testCity.vehicleId`, `shared/data/vehicles/`) and registers the van movement with Networking (`worldMovementRegistered`). `van-movement.ts` then runs, per room: one Rapier world with the city's colliders (`@taxibe/shared/physics`), one van per player, spawned at the city spawn and spread `spawnSpacingMeters` apart along the street (alternately ahead and behind, `spawnSlots` spots). Each server step applies each player's input (a player whose input is late keeps the last pedals), steps every van, resets fallen or flipped ones, and writes position, rotation, velocities and wheel angle into the player's state.

`travel-feature.ts` handles the circles to the speed road and back (`driving.travel` messages): the player must drive a vehicle stopped in the circle they name. It then emits `vehiclePlaced`, and the van movement puts the van at the arrival, or a little further when another van stands there.

## Inputs and outputs

- **In:** `shared/config/client/driving.json`, `shared/config/client/city.json`, `shared/config/server/driving.json`, vehicle data, the players' inputs (from Networking), `vehicleTuned` (parts fitted to a van, M10), `driving.travel` messages.
- **Out:** the players' state fields (synced to clients by Networking).

## Test

```
corepack pnpm --filter @taxibe/server test     # driving.test.ts: spawn spread, a van drives with throttle and keeps its pedals when an input is late; travel.test.ts: trips to the speed road, and its length
corepack pnpm --filter @taxibe/server start    # then Play online in the game
```
