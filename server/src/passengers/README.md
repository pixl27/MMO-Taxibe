# Passengers, server part (M7)

Runs the passenger simulation (`shared/src/passengers/`) in every world room, authoritative. Rules and config: `shared/src/passengers/README.md`.

## Files

| File | What it does |
|---|---|
| `module.ts` | Loads the line data (the stand-in variant's fare) and the vehicle interiors (capacities), builds the route of the stand-in buses' variant, closes service while `dayPhaseChanged` says night, and adds the passengers feature to the world room (`worldFeatureRegistered`, from Networking) |
| `capacity.ts` | A bus's capacity: its vehicle's interior's number of places; a bus whose vehicle isn't known (no crews) counts as the test city's vehicle; a vehicle without an interior gets `npcs.standInBus.capacity` |
| `world-feature.ts` | Per room: steps the simulation after the players moved, with every player who has a vehicle of their own as a bus (riders such as a receveur aren't; speed measured from the last step; capacity from the bus's vehicle in the crews' synced `buses`); mirrors passengers into the synced `passengers` map; turns what happened into server events; applies `passengerFarePaid`, then emits `passengerPaid` with the bus and fare; a bus whose driver is dropped takes no new riders; on `busEmptied` every rider of that bus gets off and each one who paid gets `passengerRefunded` with the fare |

## Inputs and outputs

- **In:** `client/passengers.json`, `client/lines.json` (world origin), `client/city.json` (the vehicle players drive), `shared/data/lines/`, `shared/data/vehicle-interiors/`, the crews' synced `buses` (each bus's vehicle), player positions in the room, the `passengerFarePaid` and `busEmptied` commands, `dayPhaseChanged` (Time, M9).
- **Out:** the `passengers` map in the world room state (only changes are sent: a waiting passenger costs its first appearance, then one byte or so per change); events `passengerBoarded` (with the line's `fare`), `passengerStopRequested`, `passengerAlighted`, `passengerGaveUp` (with its `reason`), `passengerPaid`, `passengerRefunded`, each with the room id.

## Try it

Start the server (`corepack pnpm --filter @taxibe/server start`) and the client (`corepack pnpm dev:client`), open `/src/passengers/sandbox/index.html`, press **Online**. Players spawn at the first stop (Tsena); standing still there picks up whoever appears at it.

## Tests

`passengers.test.ts` runs the real server with a real SDK client: passengers are synced, a player stopped at a stop picks them up, and a fare paid on the server reaches the client. It also checks that a world feature reusing a state field stops the server at start. `capacity.test.ts`: capacity from the interior, the driven vehicle for an unknown bus, the fallback.
