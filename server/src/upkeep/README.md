# Bus upkeep and shops (M10, server part)

The parts shop at the garage. The server decides everything (rule 16): `world-feature.ts` handles `upkeep.part` messages and checks the payload, that the player drives a vehicle of their own, that it is within the door radius of the garage, the rules (`applyPartRequest`), then the money. A buy names the level the player saw, so a late click can't buy the next one. A refusal goes back with its reason.

- **Money:** a purchase emits `purchaseRequested`; the economy checks the balance and writes the `purchase` row in one queued step. While a payment is under way the player's other requests are refused (`busy`), so a double click pays once.
- **What can be bought** comes from the car's file, `shared/data/upkeep/<vehicle id>.json`. A vehicle without one has no parts shop.
- **Garage visits:** an `upkeep.garage` message (`{ inside }`) from a driver sets `inGarage` in their `vehicleParts` entry, only at the door. Each step a driver who dropped or left the door is taken out. Their crew's clients show the garage meanwhile.
- **Condition:** each step the server steps every driven van's fuel, tyre and brake wear and engine heat from its commands and motion (not inside the garage), writes `vehicleCondition`, and retunes the van when its driving factors change.
- **Service:** `upkeep.refuel` from a driver stopped in the fuel station circle emits `fuelPurchaseRequested` (paid by the bus); `upkeep.repair` (`{ kind }`) from a driver inside the garage emits `purchaseRequested` (paid by the player) for the price × damage. Refusals go back as `upkeep.serviceRefused` (`notAtStation`, `notInGarage`, `nothingToDo`, `noMoney`, `busy`, `failed`).
- **Effect:** each step, a vehicle whose parts changed gets its new spec through `vehicleTuned` (the van movement applies it) and its `vehicleParts` state entry.

## Inputs and outputs

- **In:** `upkeep.part`, `upkeep.garage`, `upkeep.refuel` and `upkeep.repair` messages, part and vehicle data, the garage door and radius and the fuel station from `city.json`, the condition config from `client/upkeep.json`.
- **Out:** `purchaseRequested`, `fuelPurchaseRequested`, `vehicleTuned`, the `vehicleParts` and `vehicleCondition` room state, `upkeep.partRefused` and `upkeep.serviceRefused` messages.

## Limits

Owned parts are kept in memory by player name, like the ledger: a server restart loses both. They move to the database with accounts (M15).

## Test

`corepack pnpm exec vitest run server/src/upkeep` from the repo root.
