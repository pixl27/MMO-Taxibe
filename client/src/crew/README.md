# Crews, client part (M8)

The roles offered in the start box and the local player's place in a bus (design notes 1.20). Draws nothing: the UI shows the role choice and the bus list. Rules and shared types: `shared/src/crew/README.md`; server: `server/src/crew/README.md`.

## Inputs and outputs

- **In:** `crewRoleRegistered` (roles from other modules, e.g. the receveur), `connectRequested` (the role chosen), `roomJoined` (the synced `buses` and `players`), `seatRequested`, `leaveSeatRequested`, `messageFromServer` (`crew.seatRefused`).
- **Out:** `crewRoles()` in `index.ts` (driver first, then registered roles, for the start box), `localCrewChanged` (the local player's bus and role, or none), `seatChoicesChanged` (the buses whose seat for their role is free, by driver name, while they have neither a vehicle nor a seat), `seatRefused`, `messageToServer` (`crew.takeSeat`, `crew.leaveSeat`).

## Structure (Atomic Design)

| Level | Files | Job |
|---|---|---|
| atoms | `role-registry.ts` | The roles offered (a role registered twice is an error) |
| molecules | `seat-choices.ts` | Pure: the local player's place and the buses they can pick, from the room state; a key that changes only when that does |
| organisms | `synced-crew.ts` | Follows the room each frame and emits only on change; turns requests into messages |

## Tests

`crew.test.ts`: the bus list (free seats only, by driver name), the place once seated, no list for drivers or seated players, the change key, role order. In the game: see `client/src/receveur/README.md`.
