# Receveur, client part (M30)

Plays the receveur once seated in a bus (design notes 1.20): first person inside the bus, walking on its floor, or the chase camera outside; every receveur drawn standing in their bus. Adds the role to the start box with `crewRoleRegistered`. A removable module: nothing else imports it (see `shared/src/receveur/README.md`). In first person the riders of their bus are drawn on their places; the rider under the aim is outlined (the centre of the view, marked by a dot, while the mouse is captured; otherwise the mouse cursor, so aiming keeps working after switching windows or pressing Esc), white when collectable and red when not, and a click or a tap collects the fare.

## Inputs and outputs

- **In:** `localCrewChanged` (seated as receveur), `roomJoined` (synced `buses` and `receveurs`), `playersRendered` (each bus's pose is its driver's), `connectionStatusChanged`; keys and touch buttons of driving (`driving.json` keyboard, `driveControl`: forward / back walk, left / right step sideways, camera switches the view); mouse while the pointer is captured, finger drag on phones (driving camera sensitivities); `receveur.json` (walking speed, eye height, pitch limit, pose sends per second, stand-in figure); interiors `shared/data/vehicle-interiors/` and vehicle data (ground height under the body).
- **In (collection):** the synced `passengers` (bus, place, paid), `messageFromServer` `receveur.collectRefused`.
- **Out:** the camera while seated (outside, `attachLook` from driving turns and zooms it) (driving leaves it while the player rides); `messageToServer` `receveur.pose` (only while it changes, `poseSendsPerSecond` at most; sent at once before a collection), `receveur.view` and `receveur.collectFare`; `fareCollectRefused`; the figures in the scene.

## Structure (Atomic Design)

| Level | Files | Job |
|---|---|---|
| atoms | `interiors.ts`, `bus-frame.ts`, `crosshair.ts` | Bundled interiors and ground heights; body frame to world; the centre dot shown while the PC pointer is captured in first person (a plain element, no draw call) |
| molecules | `walk.ts`, `walk-input.ts`, `look-input.ts`, `collect-input.ts` | Pure walking and looking (on the floor, no faster on diagonals); keys and touch; mouse and finger look; click to collect (pointer captured: the centre of the view; not captured: the cursor) or a short tap |
| organisms | `first-person-camera.ts`, `receveur-figures.ts`, `riders.ts` | The eye inside the bus; all receveurs in one instanced mesh; the bus's riders (one unlit instanced mesh, coloured paid / unpaid; its colour buffer is created up front, because the WebGPU renderer builds the material once and would draw every rider white otherwise; the pick bounds are worked out again after the riders move, since three.js computes them only once) with the outline (an inside-out copy) and picking |
| templates | `receveur-play.ts` | Assembles them while seated; sends pose and view |

## Notes

- The eye is at `groundInBody(wheels) + floorY + eyeHeight` in the bus's body frame (interior heights are from the ground at rest).
- The van model is a windowless cargo van, dark and empty inside: first person shows little until interior art exists (roadmap M30).
- shortcut: the outside camera passes through walls (no physics world for ray casts here).

## Test

`molecules/walk.test.ts` (walking directions, diagonal speed, floor edges, angles). Server checks: `server/src/receveur/receveur.test.ts`.

In the game: start the server and `corepack pnpm dev:client`. Tab 1: name, **Chauffeur**, Jouer en ligne. Tab 2 (keep it in front, background tabs pause): name, **Receveur**, Jouer en ligne; the bus list shows "Taxi-be de <name>"; pick it. You are inside the bus in first person (dark for now); W/A/S/D walk, mouse or finger looks, C switches to the outside camera behind the bus. "Changer de taxi-be" brings the list back. Collecting: the driver stops at a stop with waiting passengers (the terminus circle); riders appear on the seats (blue: unpaid). Point the cursor at a rider, or click the view to capture the mouse (a white dot appears at the centre) and aim the dot: white outline within reach, red otherwise; click to collect (they turn green; the driver's HUD money rises with the fare). On a phone, tap the rider.
