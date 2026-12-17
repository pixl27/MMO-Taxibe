# Traffic rules (M11, server part)

Runs the traffic lights of each world room and judges every driven bus from the server's own simulated motion (rule 16). Rules: `shared/src/traffic/README.md`; design notes 1.7.

- **In:** the players' positions and velocities, `client/traffic.json`, `server/traffic.json` (the fines).
- **Out:** `fineCharged` (the economy writes a `fine` row on the bus at once), a `traffic.fined` message to the driver and everyone riding as crew, and the room's `lightPhase` (one byte, sent when it changes).
- A dropped driver is not judged: the server brakes their bus.
- **Shortcut:** every offense is fined, with no cop needed. Patrols, checkpoints and bribes come later (M11).

**Test:** `corepack pnpm exec vitest run server/src/traffic`. **Sandbox:** `corepack pnpm --filter @taxibe/server sandbox:traffic`.
