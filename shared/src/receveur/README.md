# Receveur, shared part (M30)

The receveur role: a crew member who walks inside the bus in first person and collects each fare by pointing at the passenger (design notes 1.20). **A separate, removable module:** it adds its role to crews with `crewRoleRegistered`, and nothing else depends on it. Without it the game has drivers only and every bus collects fares on boarding. **Status: role, first-person walking, cameras and fare collection done (M8 steps 3 and 4).** Server: `server/src/receveur/README.md`; client: `client/src/receveur/README.md`.

## Files

| File | What it does |
|---|---|
| `role.ts` | `RECEVEUR`: the role it registers (collects fares by hand) |
| `messages.ts` | Client → server messages (`RECEVEUR_MESSAGES`: pose, view switch, collect fare; and the server's `collectRefused` reply), each with a validator the server uses on every message (rule 16) |
| `collect.ts` | `collectRefusal()`: the rule for a valid collection (first person, same bus, not paid, within reach, plus lag slack on the server; `tooFast` for the rate limit); `riderReach()`: distance on the floor plan from the receveur to a rider's place |
| `state.ts` | `ReceveurState`, synced in the world room's `receveurs` map by bus id: who, first person or not, position and facing in the bus frame |
| `events.ts` | Server `fareCollected`, client `fareCollectRefused` |
| `config.schema.ts`, `config.ts` | `client/receveur.json`: walking speed, eye height, reach and its lag slack, collection rate limit, pose send rate, pitch limit, stand-in figures for receveurs and riders, outline, tap limits |

## Removing the receveur

Delete `shared/src/receveur/`, `server/src/receveur/`, `client/src/receveur/`, `shared/config/client/receveur.json` and `shared/i18n/receveur/`. Crews, passengers and the economy keep working: no role collects by hand, so every bus collects on boarding. The `receveurStart` point in interior data is then unused.

## Tests

`receveur.test.ts`: the role, message validators (refusing junk and impossible values), and the collection rule.
