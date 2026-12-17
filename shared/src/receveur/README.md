# Receveur, shared part (M30)

The receveur role: a crew member who walks inside the bus in first person and collects each fare by pointing at the passenger (design notes 1.20). **A separate, removable module:** it adds its role to crews with `crewRoleRegistered`, and nothing else depends on it. Without it the game has drivers only and every bus collects fares on boarding. **Status: role, first-person walking, cameras, fare collection (M8 steps 3 and 4) and stepping out at stops done.** Server: `server/src/receveur/README.md`; client: `client/src/receveur/README.md`.

## Files

| File                            | What it does                                                                                                                                                                                                                                      |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `role.ts`                       | `RECEVEUR`: the role it registers (collects fares by hand)                                                                                                                                                                                        |
| `messages.ts`                   | Client → server messages (`RECEVEUR_MESSAGES`: pose (in the bus frame, or the world once stepped out), view switch, collect fare, door; and the server's `collectRefused` and `doorRefused` replies), each with a validator the server uses on every message (rule 16)                                                        |
| `collect.ts`                    | `collectRefusal()`: the rule for a valid collection (first person, same bus, not paid, within reach, plus lag slack on the server; `tooFast` for the rate limit); `riderReach()`: distance on the floor plan from the receveur to a rider's place |
| `door.ts`                       | Stepping out at stops and back in: `doorRefusal()` (first person, near a door, the bus stopped, or slow enough to catch when stepping in; lag slack on the server), `nearestDoor()`, `doorDistanceOutside()`, where they land (`stepOutPlace()` outside facing out, `stepInPlace()` on the floor facing in), `leftBehind()` (the bus drives or they are beyond the leash), and the bus frame ↔ world on the ground (`bodyToWorld()`, `worldToBody()`, `busYaw()`, `busSpeed()`) |
| `state.ts`                      | `ReceveurState`, synced in the world room's `receveurs` map by bus id: who, first person or not, stepped out or not, position and facing (bus frame aboard, world outside)                                                                                                             |
| `events.ts`                     | Server `fareCollected`, client `fareCollectRefused`                                                                                                                                                                                               |
| `config.schema.ts`, `config.ts` | `client/receveur.json`: walking speed, eye height, reach and its lag slack, collection rate limit, pose send rate, pitch limit, door (key, reach, stopped and catch speeds, landing distance, leash, left-behind seconds), the receveur's shirt colour (they are drawn as the passengers' stand-in people), outline, tap limits                                                                |

## Removing the receveur

Delete `shared/src/receveur/`, `server/src/receveur/`, `client/src/receveur/`, `shared/config/client/receveur.json` and `shared/i18n/receveur/`. Crews, passengers and the economy keep working: no role collects by hand, so every bus collects on boarding. The `receveurStart` point in interior data is then unused.

## Tests

`receveur.test.ts`: the role, message validators (refusing junk and impossible values), and the collection rule; `door.test.ts`: stepping out and in (allowed, refused and why, lag slack), frames, where they land, and left behind.
