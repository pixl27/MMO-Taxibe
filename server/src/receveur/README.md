# Receveur, server part (M30)

Adds the receveur role to crews (`crewRoleRegistered`) and keeps where each receveur stands in their bus (`world-feature.ts`): the synced `receveurs` map by bus id, an entry at the interior's `receveurStart` in first person when one takes a seat, removed when they leave it. `receveur.pose` is only taken from the bus's own receveur, clamped to the walkable floor and to walking speed since the last pose (plus `reachSlackMeters`); `receveur.view` switches first person. Interiors are loaded from `shared/data/vehicle-interiors/`. Fare collection by hand comes next (shared README: `shared/src/receveur/README.md`). Removing this module leaves a drivers-only game: the role is then refused at join, and every bus collects fares on boarding.

## Tests

`receveur.test.ts`: a seated receveur appears at the start point in first person, walks, is kept on the floor and to walking speed, can't be moved by another player, switches view, and is removed on leaving the seat. The role itself: `server/src/crew/crew.test.ts` (with and without this module).
