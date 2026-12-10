# Passengers, client part (M7)

Reads the passengers the server syncs into the world room and reports them once per frame. It draws nothing itself: the 2D sandbox draws them now, the 3D scene (M3) will later. Rules and config: `shared/src/passengers/README.md`.

## Inputs and outputs

- **In:** `roomJoined` (Networking: the room's synced state), `connectionStatusChanged`.
- **Out:** `passengersRendered` every frame while in a room: the waiting passengers (id, variant, position) and, per bus, riders, unpaid riders and whether someone asked to stop. The objects are reused between frames.

## Sandbox

`corepack pnpm dev:client`, then open `/src/passengers/sandbox/index.html`.

- **Offline** (default, no server needed): a scripted bus drives test line 0 Mena with the same simulation as the server. Orange dots wait; the bus label shows riders; the log lists boardings and arrivals.
- **Online:** needs the game server. Your blue dot is the bus (W/S or arrows to drive, A/D to turn). Stop next to orange passengers to pick them up, then drive towards their destination and stop when the label shows `stop!`.

## Tests

`passengers.test.ts`: nothing reported before joining, waiting passengers and bus loads from the synced state (following in-place changes), nothing after going offline.
