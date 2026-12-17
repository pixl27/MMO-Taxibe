# Bus upkeep and shops (M10, client part)

The garage (its door in the city, and its inside) and the parts of the player's vehicle. The shop drawn over it is in `client/src/ui/` (`garage-screen.ts`). Rules: `shared/src/upkeep/README.md`.

- **The garage is a level of its own:** `garage-visit.ts` watches the door; going in builds `garage-interior.ts` from `shared/data/garages/tana.json` (room, lamps, lights, camera views) and shows it with the render world's `setView`, leaving drops it. The city is not drawn meanwhile. The van inside is a copy sharing the real one's models and paint; the real one is held at the door (`driveInputBlocked`).
- To change the room, edit the data: boxes, lamps and cylinders in meters around the van, one mesh each.
- **The crew sees it** (`garage-sync.ts`): online, `garageChanged` goes to the server (`upkeep.garage`, checked at the door, synced as `inGarage` in `vehicleParts`). A player riding in a bus (`ridingChanged`) whose driver is inside gets `garageWatched`: `garage-visit.ts` shows the same level with that bus (`otherVehicle()` from driving), without blocking any controls and without the shop, and shows it again after a repaint (`otherSkinApplied`).

- **Online:** requests go to the server; only the parts it syncs count. The client applies the same spec as the server, so prediction stays right.
- **Offline:** there is no money, so every part is free to try by the same rules, until the page closes. These tries never go online.

## Inputs and outputs

- **In:** `vehicleSpawned`, `cityOpened`, `vehicleTelemetry`, `garageEnterRequested`, `garageLeaveRequested`, `garageSectionShown`, `garageLook`, `skinApplied`, `partRequested` (garage screen), `walletChanged`, `roomJoined` (synced `vehicleParts`), `connectionStatusChanged`, `messageFromServer`, `ridingChanged`, `otherSkinApplied`.
- **Out:** `garageDoorChanged`, `garageChanged`, `driveInputBlocked`, `playerVehicleTuned` (driving changes the van, the gauge cluster its dial), `partsShopChanged`, `partRefused`, `garageWatched`, `messageToServer` (`upkeep.part`, `upkeep.garage`).

## Structure

| Level | Files |
|---|---|
| atoms | `part-data.ts` (`carSetup`: what each car can get, bundled from `shared/data/upkeep/`), `garage-data.ts`, `orbit.ts` (camera math) |
| organisms | `vehicle-condition.ts` (fuel, wear, heat: run offline, read from the server online; retunes the vehicle and feeds the warning lights; watches the fuel station circle and sends refuel and repair requests, free offline), `parts-shop.ts`, `garage-visit.ts`, `garage-interior.ts`, `garage-sync.ts` |

## Test

`corepack pnpm exec vitest run client/src/upkeep` from the repo root. In the game, offline play is the sandbox: stop at the blue garage, press Enter and fit any part.
