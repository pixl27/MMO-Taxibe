# Bus upkeep and shops (M10, shared part)

Vehicle parts: what they are, the rules of buying and fitting them, and what they do to a vehicle. And the vehicle's condition (`condition.ts`): fuel, tyre and brake wear and engine heat, stepped from the pedals and the motion (lowered by skill savings), turned into driving factors (engine force, grip, brake force, in `factorStep` steps) applied on top of the parts by `specWithCondition`, and the dashboard warnings. Values in `shared/config/client/upkeep.json`; synced online as `ConditionState` (whole percents, the factors in hundredths). Service (`service.ts`): the refuel quote and price (liters × `fuelPricePerLiter`) and the repair price per kind (`REPAIR_KINDS`: tyres, brakes, engine; full price × damage), with the messages and refusal reasons in `messages.ts`. Breakdowns come later. Design notes 1.8.

## How it works

- **One file per car:** `shared/data/upkeep/<vehicle id>.json` (schema `data.schema.ts`) holds everything that car can get: the names of its levels (`tiers`) and its parts. Another car can have other parts, other prices and another number of levels (1 to 10); no code changes.
- **Levels:** each part lists its levels, lowest first, with a price and a **factor** per driving value (`engineForce`, `maxSpeedKmh`, `brakeForce`, `mass`, `grip`, `downforce`). Levels are bought in order. A level **replaces** the one before it, it is not added to it.
- **The vehicle is always computed from the base:** `specWithParts(base, setup, parts)` multiplies the base vehicle by the fitted parts, each at its level. Nothing is added to an already changed vehicle, so effects can't pile up. The client (prediction) and the server (authority) run the same function.
- **Rules** (`parts.ts`, pure): buying also fits; a part needs its `requires` fitted first, at the level named (`{ "engine-map": 2 }`); fitting a part takes off what it conflicts with; removing a part takes off what needs it. Parts taken off stay owned and go back on for free.
- **Numbers in the shop** (`vehicleStats`) are estimates from the powertrain rules: top speed, 0 to 100, braking, cornering, weight. `upkeep.test.ts` drives the real physics and checks they agree.
- **Fairness is tested for every car file:** with every part at its highest level, a bus gains at most 35% top speed and 35% on its 0 to 100 time.

## Adding a car

1. The vehicle itself: `shared/data/vehicles/<id>.json` and its models. Names are fictional, never a real brand (design notes 1.13).
2. `shared/data/upkeep/<id>.json`, for example with seven levels:

```json
{
  "vehicle": "my-car",
  "tiers": [
    "upkeep.tiers.street",
    "upkeep.tiers.sport",
    "upkeep.tiers.pro",
    "upkeep.tiers.race",
    "upkeep.tiers.ultra",
    "upkeep.tiers.elite",
    "upkeep.tiers.legend"
  ],
  "parts": [
    {
      "id": "brakes",
      "category": "brakes",
      "nameKey": "upkeep.parts.brakes.name",
      "textKey": "upkeep.parts.brakes.text",
      "levels": [
        { "priceAriary": 20000, "effects": { "brakeForce": 1.05 } },
        { "priceAriary": 35000, "effects": { "brakeForce": 1.1 } }
      ]
    }
  ]
}
```

   A part may have fewer levels than the car has names. New names go in `shared/i18n/upkeep/` (Malagasy and French).
3. `corepack pnpm validate`, then the test below: they check the links between parts, the texts and the fairness limits.

A vehicle without a file drives as it is, and its garage only has skins.

## Inputs and outputs

- **In:** vehicle data, part data, `driving.json`.
- **Out:** the events `partsShopChanged`, `partRequested`, `partRefused`, `garageWatched` (client: the player's driver is inside the garage), the messages `upkeep.part`, `upkeep.partRefused` and `upkeep.garage` (`{ inside }`, read with `parseGarageVisit`), the room state field `vehicleParts` (`PartsState`, by the driver's session id: parts, and `inGarage`).

## Test

`corepack pnpm exec vitest run shared/src/upkeep` from the repo root.
