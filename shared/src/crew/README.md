# Crews, shared part (M8)

Buses separate from the players in them: a bus has a vehicle type, a **driver**, and any other roles that other modules register (the receveur, M30). Crews never depend on a particular extra role, so one can be removed and the game still works with drivers only (design notes 1.20). **Status: server and client done (steps 2 and 3).** Client part: `client/src/crew/README.md`. Server part: `server/src/crew/README.md`.

## Files

| File | What it does |
|---|---|
| `roles.ts` | `DRIVER` and `DRIVER_ROLE`; `CrewRoleDefinition` (id, name key, whether it collects fares by hand) for roles registered by other modules; `isRoleId()` |
| `messages.ts` | The join choice (`CrewChoice`: a role; no choice means driver), messages `crew.takeSeat` / `crew.leaveSeat` / `crew.seatRefused`, and validators |
| `state.ts` | `BusState`, synced in the world room's `buses` map: vehicle type, who holds each role, and `collectsOnBoarding` (true unless a crew member who collects fares by hand is aboard) |
| `config.schema.ts`, `config.ts` | `server/crew.json`: the vehicle type of a new bus |
| `events.ts` | `crewRoleRegistered` (a module adds a role), server `crewMemberJoined` / `crewMemberLeft`, client `localCrewChanged` |

Bus interiors (walkable floor, doors, passenger spots) belong to the vehicles module: `shared/src/vehicles/interior*.ts`, data in `shared/data/vehicle-interiors/`.

## Decisions (MVP)

Players pick a role at the start (just Driver when no other role is registered); a driver gets a bus of their own; any other role joins a bus where that role is free. A bus collects fares on boarding unless a crew member with a role that collects by hand is aboard. Money is counted per bus and split equally at night. Details: design notes 1.20.

## Build order

1. Interfaces and data (this), for crews, the receveur (M30) and interiors (M4).
2. Buses separate from players on the server; Networking module messages and join choices; money per bus.
3. The receveur in the client (M30): two cameras, first-person walking, drawn inside the bus for others.
4. Collecting fares (M30): riders on interior spots, outline, click or tap, server checks.
5. Disconnects (M8): pull over, grace period, refunds (design notes 1.6).

## Tests

`crew.test.ts`: the driver, role ids, and join choices (a missing choice is a driver; junk refused).
