# Crews, server part (M8)

Buses separate from the players in them (design notes 1.20). Rules and shared types: `shared/src/crew/README.md`.

## Files

| File | What it does |
|---|---|
| `module.ts` | Keeps the role registry (the driver, plus roles added with `crewRoleRegistered`, e.g. by the receveur module) and adds the crew feature to the world room |
| `world-feature.ts` | Per room: a driver gets a bus (`buses` map; bus id = the driver's session id); any other role joins with `hasVehicle` false and takes a free seat with `crew.takeSeat` (refused with `crew.seatRefused` when taken or gone), riding along (`ridesWith`); `crew.leaveSeat` frees it; a driver leaving removes the bus (emptied first) and frees the others; a bus without a connected fare collector aboard pays fares on boarding (`passengerBoarded` → `passengerFarePaid`); disconnects (design notes 1.6): while a driver is dropped, `adjustCommands` replaces their input with `pullOverCommand` (the bus stops), and after `emptyBusGraceSeconds` without them it emits `busEmptied` (once per absence; a driver back in time keeps the run) |

## Inputs and outputs

- **In:** `server/crew.json` (vehicle type of new buses, grace period, stop speed); players' `connected` flag (Networking); join options' `crew` choice; messages `crew.takeSeat`, `crew.leaveSeat`; `crewRoleRegistered`; `passengerBoarded`.
- **Out:** the `buses` map in the room state; players' `hasVehicle` and `ridesWith`; events `crewMemberJoined`, `crewMemberLeft`, `passengerFarePaid`, `busEmptied`; the input of dropped drivers; message `crew.seatRefused`. Joins with an unknown role are refused.

## Tests

`crew.test.ts` runs the real server with SDK clients: a driver gets a bus, a receveur takes its seat and rides along, a taken seat and a missing bus are refused, the driver leaving frees the receveur, fares are collected on boarding only while no receveur is aboard, and without the receveur module the role is refused. Disconnects: a dropped driver's bus takes no new riders and is emptied once after the grace period, every rider who had paid refunded; a driver back within it keeps the run and the riders; a dropped receveur's bus collects on boarding until they reconnect; a driver leaving empties the bus with refunds.
