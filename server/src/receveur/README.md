# Receveur, server part (M30)

Adds the receveur role to crews (`crewRoleRegistered`). First-person movement and fare collection by hand come in the next steps (shared README: `shared/src/receveur/README.md`). Removing this module leaves a drivers-only game: the role is then refused at join, and every bus collects fares on boarding.

## Tests

Covered by `server/src/crew/crew.test.ts` (with and without this module).
