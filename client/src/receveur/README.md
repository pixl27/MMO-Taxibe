# Receveur, client part (M30)

Plays the receveur once seated in a bus (design notes 1.20): first person inside the bus, walking on its floor, or the chase camera outside; every receveur drawn standing in their bus. Adds the role to the start box with `crewRoleRegistered`. A removable module: nothing else imports it (see `shared/src/receveur/README.md`). Riders are drawn in every bus by the passengers module (`client/src/passengers/`); in first person the rider of their bus under the aim is outlined (unpaid riders of their bus carry a marker: `markUnpaidRiders`) (the centre of the view, marked by a dot, while the mouse is captured; otherwise the mouse cursor, so aiming keeps working after switching windows or pressing Esc), white when collectable and red when not, and a click or a tap collects the fare.

## Inputs and outputs

- **In:** `localCrewChanged` (seated as receveur), `roomJoined` (synced `buses` and `receveurs`), `playersRendered` (each bus's pose is its driver's), `connectionStatusChanged`; keys and touch buttons of driving (`driving.json` keyboard, `driveControl`: forward / back walk, left / right step sideways, camera switches the view); mouse while the pointer is captured, finger drag on phones (driving camera sensitivities); `receveur.json` (walking speed, eye height, pitch limit, pose sends per second, stand-in figure); interiors and the bus frame from the passengers module (`vehicleInterior`, `vehicleGround`, `busPointToWorld`), and its riders (`pickRider`, `outlineRider`).
- **In (door):** the synced `players` (the bus's pose and velocity) and `receveurs` (stepped out or not), `messageFromServer` `receveur.doorRefused`, the door key (`receveur.json` `door.key`), translations `receveur.door.*`.
- **In (collection):** the synced `passengers` (bus, place, paid), `messageFromServer` `receveur.collectRefused`.
- **Out:** the camera while seated (outside, `attachLook` from driving turns and zooms it) (driving leaves it while the player rides); `messageToServer` `receveur.pose` (only while it changes, `poseSendsPerSecond` at most; sent at once before a collection), `receveur.view` and `receveur.collectFare`; `fareCollectRefused`; the figures in the scene.

## Structure (Atomic Design)

| Level     | Files                                                           | Job                                                                                                                                                                                                          |
| --------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| atoms     | `crosshair.ts`, `door-button.ts`                                | The centre dot shown while the PC pointer is captured in first person (a plain element, no draw call); the door button (Descendre / Monter) with a note under it (the bus is moving, go back to the door, the left-behind countdown) |
| molecules | `walk.ts`, `walk-input.ts`, `look-input.ts`, `collect-input.ts`, `door-input.ts` | Pure walking and looking (on the floor aboard, on open ground outside, no faster on diagonals); the door key; keys and touch; mouse and finger look; click to collect (pointer captured: the centre of the view; not captured: the cursor) or a short tap |
| organisms | `first-person-camera.ts`, `receveur-figures.ts`                 | The eye inside the bus (or outside it); all receveurs as the passengers' stand-in people in one instanced mesh, in the receveur's shirt (`figure.shirtColor`), skin and trousers from their session id |
| templates | `receveur-play.ts`                                              | Assembles them while seated; sends pose, view and door; outside the bus, the eye and the figure are placed in the world on the ground under the bus |
| sandbox   | `sandbox/index.html`, `sandbox.ts`, `fake-bus.ts`               | The test page (below): the real render, passengers and receveur modules, with `fake-bus.ts` standing in for the server and crews                                                                             |

## Notes

- The eye is at `groundInBody(wheels) + floorY + eyeHeight` in the bus's body frame (interior heights are from the ground at rest).
- The van model is a windowless cargo van, dark inside. Until interior art exists, the passengers module draws a stand-in cabin from the interior data (seats and floor); the walls stay dark (roadmap M30).
- shortcut: the outside camera passes through walls (no physics world for ray casts here).

## Sandbox

Double-click `launch-receveur-sandbox.bat` at the repo root, or run `corepack pnpm dev:client` (no game server needed) and open http://localhost:5173/src/receveur/sandbox/index.html.

- **What it runs:** the real render, passengers and receveur modules, with `fake-bus.ts` standing in for networking and crews.
  - One bus of the van type, with 10 riders on their places (from `shared/data/vehicle-interiors/van.json`, so interior edits show here at once).
  - You are its receveur, starting at the interior's start point in first person.
- **The fake server** answers with the same shared rules as the real one: positions are kept on the floor, and collections are checked with `collectRefusal` and the server's slack.
- **Door:** parked, walk to the back door and press E (or the button) to step out; E at the door steps back in; set the bus driving while outside and the countdown puts you back aboard.
- **Panel:** board one rider, fill the bus, empty it, make everyone owe their fare again, and park the bus or drive it in a circle. It also shows where the server has you and its last answer.
- **Not on this page:** a paint job, so the windows are opaque from outside.

## Test

`molecules/walk.test.ts` (walking directions, diagonal speed, floor edges, angles); `sandbox/fake-bus.test.ts` (boarding seats first up to the capacity, the pose kept on the floor, collections accepted or refused with the reason, the bus on its circle, stepping out and back in, put back aboard when the bus leaves; on a fixed van in `sandbox/fixtures/`). Server checks: `server/src/receveur/receveur.test.ts`.

In the game: start the server and `corepack pnpm dev:client`. Tab 1: name, **Chauffeur**, Jouer en ligne. Tab 2 (keep it in front, background tabs pause): name, **Receveur**, Jouer en ligne; the bus list shows "Taxi-be de <name>"; pick it. You are inside the bus in first person (stand-in seats and floor, dark walls); W/A/S/D walk, mouse or finger looks, C switches to the outside camera behind the bus. "Changer de taxi-be" brings the list back. Collecting: the driver stops at a stop with waiting passengers (the terminus circle); riders appear on the seats, a yellow marker over each one who hasn't paid. Point the cursor at a rider, or click the view to capture the mouse (a white dot appears at the centre) and aim the dot: white outline within reach, red otherwise; click to collect (their marker goes; the driver's HUD money rises with the fare). Stepping out: at a stop, walk to the door and press E (or the "Descendre" button); "Monter" at the door steps back in; if the driver drives off, a countdown puts you back aboard. On a phone, tap the rider.
