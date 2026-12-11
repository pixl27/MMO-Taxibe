# Receveur, client part (M30)

Plays the receveur once seated in a bus (design notes 1.20): first person inside the bus, walking on its floor, or the chase camera outside; every receveur drawn standing in their bus. Adds the role to the start box with `crewRoleRegistered`. A removable module: nothing else imports it (see `shared/src/receveur/README.md`). Fare collection by hand comes next.

## Inputs and outputs

- **In:** `localCrewChanged` (seated as receveur), `roomJoined` (synced `buses` and `receveurs`), `playersRendered` (each bus's pose is its driver's), `connectionStatusChanged`; keys and touch buttons of driving (`driving.json` keyboard, `driveControl`: forward / back walk, left / right step sideways, camera switches the view); mouse while the pointer is captured, finger drag on phones (driving camera sensitivities); `receveur.json` (walking speed, eye height, pitch limit, pose sends per second, stand-in figure); interiors `shared/data/vehicle-interiors/` and vehicle data (ground height under the body).
- **Out:** the camera while seated (driving leaves it while the player rides); `messageToServer` `receveur.pose` (only while it changes, `poseSendsPerSecond` at most) and `receveur.view`; the figures in the scene.

## Structure (Atomic Design)

| Level | Files | Job |
|---|---|---|
| atoms | `interiors.ts`, `bus-frame.ts` | Bundled interiors and ground heights; body frame to world |
| molecules | `walk.ts`, `walk-input.ts`, `look-input.ts` | Pure walking and looking (on the floor, no faster on diagonals); keys and touch; mouse and finger look |
| organisms | `first-person-camera.ts`, `receveur-figures.ts` | The eye inside the bus; all receveurs in one instanced mesh |
| templates | `receveur-play.ts` | Assembles them while seated; sends pose and view |

## Notes

- The eye is at `groundInBody(wheels) + floorY + eyeHeight` in the bus's body frame (interior heights are from the ground at rest).
- The van model is a windowless cargo van, dark and empty inside: first person shows little until interior art exists (roadmap M30).
- shortcut: the outside camera passes through walls (no physics world for ray casts here).

## Test

`molecules/walk.test.ts` (walking directions, diagonal speed, floor edges, angles). Server checks: `server/src/receveur/receveur.test.ts`.

In the game: start the server and `corepack pnpm dev:client`. Tab 1: name, **Chauffeur**, Jouer en ligne. Tab 2 (keep it in front, background tabs pause): name, **Receveur**, Jouer en ligne; the bus list shows "Taxi-be de <name>"; pick it. You are inside the bus in first person (dark for now); W/A/S/D walk, mouse or finger looks, C switches to the outside camera behind the bus. "Changer de taxi-be" brings the list back.
