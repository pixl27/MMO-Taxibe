# Traffic rules (M11, shared part)

Road signs, traffic lights and traffic offenses of the city. Pure and seeded: the server judges with them online, the client offline. Design notes 1.7.

| File | What it does |
|---|---|
| `signs.ts` | `generateTrafficSigns(streets, seed, cfg)`: lights or stop signs per crossing, speed limit signs along the streets. `placeOnStreets()`: the street, side and next crossing of a moving vehicle |
| `lights.ts` | One cycle of four phases for the whole city; each crossing says which street is green first. `stepLights()`, `lightColor()` |
| `offenses.ts` | `createOffenseWatch(signs, cfg).step(dt, motion, lights)`: `speeding`, `redLight`, `stopSign`, `wrongWay`, each once. Judged at the vehicle's centre, so a nose over the line is no offense |
| `events.ts` | Client events for the screen: `roadSignalChanged`, `offenseFined` |
| `messages.ts` | The server's `traffic.fined` message and the synced `lightPhase` field |
| `config.schema.ts` | `client/traffic.json` (signs, lights, thresholds, looks) and `server/traffic.json` (fines) |

**In:** `CityLayout.streets`, the city seed, the config. **Out:** signs, light colors, offenses.

**Test:** `corepack pnpm exec vitest run shared/src/traffic`. **Sandbox:** `corepack pnpm --filter @taxibe/server sandbox:traffic` prints the map of signs and the fines of a bus that never stops.
