# Crews, shared part (M8)

Buses separate from the players in them: a bus has a vehicle type, a **driver**, and any other roles that other modules register (the receveur, M30). Crews never depend on a particular extra role, so one can be removed and the game still works with drivers only (design notes 1.20). **Status: steps 1–5 done (the AI crew member is phase 3).** Client part: `client/src/crew/README.md`. Server part: `server/src/crew/README.md`.

## Files

| File | What it does |
|---|---|
| `roles.ts` | `DRIVER` and `DRIVER_ROLE`; `CrewRoleDefinition` (id, name key, whether it collects fares by hand) for roles registered by other modules; `isRoleId()` |
| `messages.ts` | The join choice (`CrewChoice`: a role; no choice means driver), messages `crew.takeSeat` / `crew.leaveSeat` / `crew.seatRefused`, and validators |
| `state.ts` | `BusState`, synced in the world room's `buses` map: vehicle type, who holds each role, and `collectsOnBoarding` (true unless a crew member who collects fares by hand is aboard) |
| `config.schema.ts`, `config.ts` | `server/crew.json`: the vehicle type of a new bus, the grace period before a bus whose driver dropped is emptied, and the speed below which a stopping bus holds with the handbrake |
| `pull-over.ts` | `pullOverCommand(vehicle, stopSpeed)`: the input that stops a dropped driver's bus (brake while moving forward, then the handbrake; never reverse); `forwardSpeed()` |
| `events.ts` | `crewRoleRegistered` (a module adds a role), server `crewMemberJoined` / `crewMemberLeft`, client `localCrewChanged` |

Bus interiors (walkable floor, doors, passenger spots) belong to the vehicles module: `shared/src/vehicles/interior*.ts`, data in `shared/data/vehicle-interiors/`.

## Decisions (MVP)

Players pick a role at the start (just Driver when no other role is registered); a driver gets a bus of their own; any other role joins a bus where that role is free. A bus collects fares on boarding unless a connected crew member with a role that collects by hand is aboard. Money is counted per bus and split equally at night. Details: design notes 1.20.

Disconnects (design notes 1.6; MVP, until the AI crew member): a dropped driver's bus stops where it is and takes no new riders; if the driver is not back within `emptyBusGraceSeconds`, the bus is emptied (riders who paid are refunded from the bus's earnings, the others leave without paying). A dropped receveur's bus collects on boarding until they are back. A driver who leaves the game takes the bus away, emptied the same way.

## Build order

1. Interfaces and data (this), for crews, the receveur (M30) and interiors (M4).
2. Buses separate from players on the server; Networking module messages and join choices; money per bus.
3. The receveur in the client (M30): two cameras, first-person walking, drawn inside the bus for others.
4. Collecting fares (M30): riders on interior spots, outline, click or tap, server checks.
5. Disconnects (M8): pull over, grace period, refunds (design notes 1.6).

## Tests

`crew.test.ts`: the driver, role ids, join choices (a missing choice is a driver; junk refused), and the stop input (forward speed in any heading; brake, then handbrake, never reverse).
