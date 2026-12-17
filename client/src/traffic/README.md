# Traffic rules (M11, client part)

Draws the road signs and traffic lights, and tells the screen what they ask of the player. Rules: `shared/src/traffic/README.md`; design notes 1.7.

| Level | Files |
|---|---|
| atoms | `plate.ts` (a sign plate and its painted texture) |
| organisms | `road-signs.ts` (posts, stop lines, plates, lamps: four draw calls for the city), `traffic-watch.ts` (limit, next sign, offenses) |

- **In:** `cityOpened`, `vehicleTelemetry`, `ridingChanged`, the room's `lightPhase` and `traffic.fined` messages.
- **Out:** `roadSignalChanged`, `offenseFined`, shown by `client/src/ui/organisms/traffic-panel.ts`.
- Offline the lights and the offenses run here, without fines (there is no money offline).
- Signs and posts are not solid, like the bus stop signs.

**Test:** `corepack pnpm exec vitest run client/src/traffic`. **Try it:** drive in the test city, offline or online.
