# Roadmap

Checklist of all planned work, **grouped by module** so each person can work on one module without touching anyone else's files. Section numbers like (1.6) refer to `docs/design-notes.md`.

## How to use this list

- **Claim a module** by writing your git account name next to **Owner**. One owner per module at a time.
- **Only edit your module's folders** (listed under **Owns**). If you need a change in another module, ask its owner or open a small separate change for it.
- **Modules talk only through public interfaces:** each module folder exposes an `index.ts`; other modules import only from that file, never from inside the folder. Types and data shared between client and server live in the module's own `shared/<module>/` folder.
- **No central lists to edit:** config values, translations, sound entries and data files are split per module (e.g. `shared/config/police.json`, `shared/i18n/police/`, `shared/sounds/police.json`) and discovered automatically, so adding something never means editing a file another module also edits.
- **Core is the one shared hotspot.** Changes to M2 are small, rare and agreed with its owner first.
- **Two kinds of dependencies** per module: **Needs to start** lists what must exist before you can write code (usually the repo layout from M1 and other modules' *interfaces*, not their finished code). **Needs to test in-game** lists the modules that must work before you can see yours running in the real game. Until then, use your module's own **sandbox**.
- **Every code module has a sandbox:** a small test page or script that runs the module alone, with fake inputs. It's usually the module's first task, and it's how the module is tested separately from the others.
- **Phase tags** show when a task is needed: **P0** foundations, **P1** MVP (1.4), **P2** first real neighborhood, **P3** core MMO systems, **P4** progression and business, **P5** later. Do lower phases first; within a phase, modules run in parallel.
- **Tick a box** (`[x]`) when the task is done, tested and logged in `docs/feature-updates.md`. Add new tasks to the right module.

## Interfaces first

To let most modules start at the same time:

1. **M1:** set up the repo layout, TypeScript, lint and tests (a day or two).
2. **M2 interfaces:** publish Core's interfaces as typed stubs (how modules read config and translations, hook into the game loop, send events, start on the server).
3. **Each module defines its own `index.ts` interface first**, as types and stubs, and shares it with the owners of modules that depend on it. Changes to a published interface are agreed with those owners.
4. **Then everyone works in parallel**, coding against interfaces and testing in their sandbox, while M2 and the others fill in the real code.

Until a module you depend on is finished, use a stand-in for it **inside your own folder** (e.g. a fake config or a fake bus in your tests or sandbox). Never edit another module's folder to unblock yourself.

## Phase overview

| Phase | Modules involved |
|---|---|
| P0 Foundations | M1, M2 |
| P1 MVP | M3–M9, M13, M14, M24, M25, M27, M29, M30 |
| P2 First neighborhood | M3, M6, M20, M21, M22, M24, M26 |
| P3 Core MMO systems | M8, M10–M12, M15–M17, M23, M24 |
| P4 Progression and business | M17–M19, M20, M23, M26, M27 |
| P5 Later | M20, M25, M26, M28 |

---

## M1. Repo, build and CI
**Owns:** root config files, `.github/`, `.gitignore`, `.env.example` · **Needs to start:** nothing · **Needs to test in-game:** — · **Owner:**

- [x] P0 · Design notes, GDD generator, development rules, feature log, credits file
- [x] P0 · Repo layout: `shared/`, `client/`, `server/`, `tools/` packages (TypeScript workspaces)
- [x] P0 · ESLint + Prettier, enforced
- [x] P0 · Test runner set up for every package
- [x] P0 · `.env.example` (no secrets in git)
- [x] P0 · Environment loading in the server (with M2's server bootstrap)
- [x] P0 · CI: lint, formatting, type check, tests and client build on every push
- [x] P0 · CI: data/config validation
- [x] P0 · Lockfile and automated dependency vulnerability checks in CI, Dependabot (1.18)
- [x] P0 · Docker setup: the server, and later PostgreSQL and Redis, run in containers, same setup locally and on any host (1.17). Tested by the `docker` CI job
- [ ] P0 · Choose the low-end reference Android phone for performance budgets

## M2. Core
**Owns:** `shared/core/`, `client/core/`, `server/core/` · **Needs to start:** M1 · **Needs to test in-game:** M1 · **Owner:**

- [x] P0 · **First:** publish all Core interfaces as typed stubs (config, translations, game loop hooks, events, server module startup), so other modules can start (see "Interfaces first")
- [x] P0 · Sandbox: a minimal client page and server process that start an empty module, to test Core alone
- [x] P0 · Schema validation helpers (content is data)
- [x] P0 · Config loader: per-domain files in `shared/config/`, auto-discovered, schema-validated, fails on invalid values (1.16)
- [x] P0 · Translation loader: per-module files in `shared/i18n/`, Malagasy and French
- [x] P0 · Seeded random number generator (reproducible generation)
- [x] P0 · Client app shell: game loop, asset loader, module startup (scene setup belongs to M3)
- [x] P0 · Server bootstrap: process startup, module startup, room registry
- [x] P0 · Event bus for modules to communicate without importing each other's internals

## M3. Rendering and world display
**Owns:** `client/render/` · **Needs to start:** M1, M2 interfaces · **Needs to test in-game:** M2 · **Owner:**

- [ ] P1 · Sandbox: a test scene (ground, sky, light, free camera) to try rendering and quality presets alone
- [x] P1 · Scene setup: Three.js renderer (WebGPU with WebGL fallback), scene, camera, basic lighting
- [ ] P1 · Closed circuit scene with a few stops (simple art)
- [ ] P1 · Quality presets (Low/Medium/High) and adaptive resolution
- [ ] P1 · Day-night lighting driven by the game clock (1.5)
- [ ] P2 · Floating origin
- [ ] P2 · Chunk streaming, LOD and impostors, culling
- [ ] P2 · Static city drawn without per-object updates: merged, instanced or batched meshes, one draw call per kind of thing (1.19)
- [ ] P2 · Baked lightmap support (Blender output)

## M4. Driving and vehicles
**Owns:** `shared/vehicles/`, `server/driving/`, `client/driving/` · **Needs to start:** M1, M2 interfaces · **Needs to test in-game:** M2, M3 (on screen), M5 (online) · **Owner:**

- [ ] P1 · Sandbox: flat ground, a box bus and a debug camera to tune driving without the real scene
- [x] P1 · Vehicle definitions as data (dimensions, mass, engine, capacity) (`shared/data/vehicles/`; capacity is the interior's number of places, used by the server's passengers since 2026-12-14)
- [x] P1 · Placeholder bus model (minibus from the Godot prototype)
- [x] P1 · Arcade driving with Rapier, shared by server (authoritative) and client (prediction) (`@taxibe/shared/physics`; the server runs the vans in the test city, `server/src/driving/`)
- [x] P1 · Touch and keyboard controls
- [ ] P1 · Server can take control to pull a bus over safely (used by M8)
- [x] P1 · Vehicle interior data: walkable floor, doors, seat and standing spots per vehicle type, schema-validated; capacity = number of spots (1.20; schema and floor geometry in `shared/src/vehicles/`, the van's hand-made interior in `shared/data/vehicle-interiors/`, replaced by the editor's, M29)
- [ ] P3 · Collision events with impact data (consumed by M11)
- [ ] P3 · Shared vehicle store used by driving, traffic, police, collisions and upkeep: a small ECS or typed arrays, as the scale benchmark decides (M24, 1.19)

## M5. Networking
**Owns:** `shared/src/networking/`, `server/src/networking/`, `client/src/networking/` · **Needs to start:** M1, M2 interfaces · **Needs to test in-game:** M2, M4 (something to sync) · **Owner:** MiradoRalafi

- [x] P1 · Sandbox: two headless test clients moving dots through a room, with lag and drop simulation
- [x] P1 · Colyseus server, authoritative, one room for ~20 players
- [x] P1 · State sync, lean messages (mobile data)
- [x] P1 · Client prediction and reconciliation (the van's physics, rolled back and replayed; dots when no vehicle is offered)
- [x] P1 · Reconnection and connection events (connected, dropped, back) for other modules
- [x] P1 · Simple test login (replaced by M15)
- [x] P1 · Validate and rate-limit every client message; HTTPS/WSS only (1.18) (TLS itself is set up on the reverse proxy when deploying)
- [ ] P2 · Interest management: send velocities only to the van's owner and nearby players only (the online van costs ~0.5 KB/s per moving player, design-notes 1.17); the same for every world feature (passengers, traffic), so each player gets only what is near them (1.19)
- [ ] P3 · Area rooms: the city split into areas, one room (or cluster) per area, players handed over between them (1.19)
- [ ] P3 · Redis for presence, matchmaking and sessions across several game servers (1.17)
- [ ] P4 · Split into services when needed: game servers, API server, background jobs (1.17)

## M6. Lines and routes data
**Owns:** `shared/src/lines/`, `shared/data/lines/`, `shared/i18n/lines/` · **Needs to start:** M1, M2 interfaces · **Needs to test in-game:** M2, M3 (stops shown in game) · **Owner:**

- [x] P1 · Sandbox: a command that validates line data and prints display names and routes
- [x] P1 · Schemas: line families, variants, mark type registry, stops, routes (1.1)
- [x] P1 · Mark type registry with suffix, color, branch symbol
- [x] P1 · Line data for the MVP circuit
- [x] P1 · Display names and signboard text generated from marks
- [ ] P2 · Real lines for the first neighborhood (from M21)

## M7. Passengers
**Owns:** `shared/src/passengers/`, `server/src/passengers/`, `client/src/passengers/` · **Needs to start:** M1, interfaces of M2, M6 · **Needs to test in-game:** M3, M4, M6 · **Owner:** MiradoRalafi

- [x] P1 · Sandbox: a fake bus moving along a test route, with passengers spawning, boarding and leaving
- [x] P1 · Test city bus run: accept the route at the terminus (bus free → working), people wait at stops with a destination, get on and off while the bus stands at a stop
- [x] P1 · Passenger NPCs: spawn, wait at stops or flag the bus down, board, ride, get off at their destination (server, synced; until real buses run on the server, every player is a stand-in bus)
- [x] P1 · Paid / unpaid state per passenger, readable by M8
- [x] P1 · Passenger visuals and simple animations: low-poly stand-in people, standing and seated, looks picked from each id, idle sway in the shader; unpaid marker for the receveur (2026-12-17; `client/src/passengers/atoms/person-*.ts`, sandbox `people.html`)
- [ ] P2 · Character models for passengers (with the art kit, M26) and walking animations once passengers walk to and from the bus
- [x] P1 · Riders take a seat or standing spot from the vehicle's interior data (seats first) and are drawn there inside the bus, for every player (1.20; `client/src/passengers/organisms/synced-riders.ts`)
- [ ] P2 · Simulation level of detail: passengers simulated one by one only near buses and players, counts per stop elsewhere; crowd stored in typed arrays, synced through interest management (1.19)
- [ ] P4 · Demand by time of day and area (data from the passenger demand editor, M23)

## M8. Crews
**Owns:** `shared/src/crew/`, `server/src/crew/`, `client/src/crew/` · **Needs to start:** M1, interfaces of M4, M5, M7 · **Needs to test in-game:** M4, M5, M7, M13 · **Owner:** MiradoRalafi

Buses separate from players: the driver, and roles registered by other modules (M30). Must keep working with drivers only (1.20).

- [x] P1 · Sandbox: a scripted bus with test passengers to try roles and disconnect cases without real players (`server/src/crew/sandbox.ts`, `launch-crews-sandbox.bat`)
- [x] P1 · Interface: driver role, registered roles, join choice, bus state, events (`shared/src/crew/`)
- [x] P1 · Crews on the server: buses separate from players, the driver gets a bus of their own, registered roles join without a vehicle and take a free seat (`crew.takeSeat`), ride along with the bus; auto-collect without a fare collector; money per bus, split equally (1.20; `server/src/crew/`)
- [x] P1 · Role choice in the start box (when a role other than driver is registered), and the bus list for a player who has no seat yet; leave the seat to pick another bus (`client/src/crew/`, `client/src/ui/`)
- [x] P1 · Disconnect, whole crew offline: pull over, 1-minute grace period, refund paid fares, empty the bus (1.6; MVP: any dropped driver, the bus stops where it is)
- [ ] P3 · AI crew member for solo players
- [ ] P3 · Disconnect, partner still online: AI takes over the role until the player returns during the run (1.6)

## M30. Receveur
**Owns:** `shared/src/receveur/`, `server/src/receveur/`, `client/src/receveur/` · **Needs to start:** M1, interfaces of M4 (interiors), M7, M8 · **Needs to test in-game:** M4, M5, M7, M8 · **Owner:** MiradoRalafi

The receveur role, as a removable module: it registers its role with crews, and nothing depends on it (1.20).

- [x] P1 · Interface: role, messages with validators, collection rule, synced state, events (`shared/src/receveur/`)
- [x] P1 · Sandbox: a bus interior with test riders to walk around and collect fares without a server (`client/src/receveur/sandbox/`)
- [x] P1 · Cameras: outside (chase) and first person, like the driver (1.20; `client/src/receveur/`)
- [x] P1 · First-person movement on the bus's walkable floor while it drives (kept relative to the bus; position checked by the server: own bus only, on the floor, no faster than walking) (1.20)
- [x] P1 · Receveurs drawn standing in their bus, or beside it once stepped out (the passengers' stand-in people in a receveur's shirt, one instanced mesh)
- [ ] P1 · Bus interior art for first person: the van model is a windowless cargo van, dark inside (windows, walls, interior light; with M29 and the art kit). Stand-in cabin done 2026-12-14: seats and floor drawn from the interior data (`client/src/passengers/organisms/bus-cabins.ts`)
- [x] P1 · Collect fares: point at a passenger (outlined) and click, tap on phones; the server checks first person, reach and unpaid (1.20)
- [x] P2 · Step out of the bus at stops and back in; rule for a bus that drives off without its receveur (1.20; `shared/src/receveur/door.ts`; flat ground, no walls outside yet)
- [ ] P3 · Calling destinations, choosing who boards, packing seats, giving correct change (1.20)

## M9. Economy and day cycle
**Owns:** `shared/economy/`, `server/economy/`, `server/time/`, `client/economy/` · **Needs to start:** M1, M2 interfaces · **Needs to test in-game:** M5, M13 (shown on the HUD) · **Owner:** MiradoRalafi

- [x] P1 · Sandbox: a fast-forward clock and a fake day of fares and costs to check the numbers
- [x] P1 · Game clock: 60-minute day, 50 min service, 10 min night, from config (1.5)
- [x] P1 · Fares, fuel cost, daily versement, earnings (fares paid on boarding until M8)
- [x] P1 · Money ledger: append-only transactions in whole ariary, balances computed from it (1.17; in memory until M15)
- [ ] P3 · Ledger anomaly alerts: impossible earnings, money moving between linked accounts (1.18)
- [x] P1 · Night phase: end runs, settle the versement (passengers stop boarding; buses returning to the garage comes with M10/M13)
- [ ] P3 · Fines and payments API used by M10 and M11
- [ ] P4 · Economy balancing with the simulator (M23)

## M10. Bus upkeep and shops
**Owns:** `shared/upkeep/`, `server/upkeep/`, `client/upkeep/` · **Needs to start:** M1, interfaces of M4, M9 · **Needs to test in-game:** M4, M9, M13 · **Owner:**

- [ ] P3 · Sandbox: a test bus that wears and breaks down on a fast clock, with a test shop
- [x] P3 · Fuel stations and refueling (one station, fuel paid by the bus, 1.8)
- [x] P3 · Vehicle condition: fuel, tyre and brake wear, engine heat that change the driving, server-run online, warning lights and gauges, paid repairs in the garage (1.8)
- [ ] P3 · Breakdowns (stalling, flat tire), damage from crashes (1.8)
- [x] P3 · Parts shop at the garage: fair upgrades with levels, in-game money only (one file per car in `shared/data/upkeep/`; kept in server memory until M15)
- [ ] P3 · Replacement parts in the shop (with wear)
- [ ] P3 · Who pays: owner upkeep vs renting crew damage and fuel

## M11. Traffic, collisions and police
**Owns:** `shared/traffic/`, `server/traffic/`, `client/traffic/` · **Needs to start:** M1, interfaces of M4, M9 · **Needs to test in-game:** M3, M4, M9 · **Owner:**

- [ ] P3 · Sandbox: a test junction with scripted crashes to check fault rules, and a test cop for fines and bribes
- [ ] P3 · NPC cars, motorbikes and pedestrians, stored data-oriented (typed arrays, pools, spatial grid), simpler simulation far from players, instanced drawing (1.19)
- [ ] P3 · NPC driver profiles: careful, normal, reckless (behavior only) (1.7)
- [ ] P3 · Rolling vehicle record and traffic-law fault rules, shared fault (1.7)
- [ ] P3 · Collision penalties and damage reports to M10
- [x] P3 · Road signs, traffic lights, offenses (speeding, red light, stop sign, wrong side) and automatic fines paid by the bus (1.7; `sandbox:traffic`)
- [ ] P3 · Police: patrols and checkpoints; a cop must see an offense to fine it
- [ ] P3 · Bribes with hidden cop personalities and configurable odds (1.7, 1.16)
- [ ] P4 · Police record for repeat offenders (option)

## M12. Weather
**Owns:** `shared/weather/`, `server/weather/`, `client/weather/` · **Needs to start:** M1, interfaces of M2, M3 · **Needs to test in-game:** M3 · **Owner:**

- [ ] P3 · Sandbox: a weather switcher in the test scene
- [ ] P3 · Weather state on the server: rain, fog, wind, thunderstorms; rainy and dry seasons (1.9)
- [ ] P3 · Visuals: rain, fog, lightning, wet roads
- [ ] P3 · Gameplay effects: road grip, flooding in low-lying streets

## M13. UI and HUD
**Owns:** `client/ui/` · **Needs to start:** M1, M2 interfaces · **Needs to test in-game:** M2 · **Owner:**

- [ ] P1 · Sandbox: a page showing every UI screen with fake data, in both languages
- [ ] P1 · UI framework: HTML/CSS overlays, touch-first, all text through translations
- [x] P1 · Gauge cluster (rev counter, speedometer, gear, trip) and GTA-style minimap with objective (design notes, Driving HUD)
- [ ] P1 · Main menu, role choice, HUD (speed, fuel, money, time, passengers) (speed, money and time done; riders see no gauges)
- [ ] P1 · Settings: quality preset, language, sound
- [ ] P3 · Screens other modules need (shops, police stop, chat) built as components those modules plug in

## M14. Audio
**Owns:** `client/audio/` · **Needs to start:** M1, M2 interfaces · **Needs to test in-game:** M2 (other modules trigger the sounds) · **Owner:**

- [ ] P1 · Sandbox: a sound board that plays every sound ID from the manifests
- [x] P1 · Audio engine: plays sounds by ID through per-module manifests (1.12)
- [ ] P1 · Procedural generators: engine, horn, brakes, doors, crowd, rain (engine, turbo, tyres, road, hits done)
- [ ] P4 · Swap in custom recordings and music (manifest changes only)

## M15. Accounts and persistence
**Owns:** `server/accounts/`, `server/db/` · **Needs to start:** M1, M5 interfaces · **Needs to test in-game:** M5 · **Owner:**

- [ ] P3 · Sandbox: a test login page and a local test database
- [ ] P3 · PostgreSQL with Drizzle, migrations in the repo, one least-privilege database user per service (1.17)
- [ ] P3 · Login: phone number + SMS code, Google, Facebook; account linking and recovery (1.11)
- [ ] P3 · Multi-account detection
- [ ] P3 · Login security: SMS code limits and lockouts, SMS pumping protection, hashed expiring session tokens, re-login for sensitive actions (1.18)
- [ ] P3 · Encrypted off-site backups, with a tested restore
- [ ] P3 · Saving players, money, buses, fines

## M16. Social: chat, voice, moderation
**Owns:** `shared/social/`, `server/social/`, `client/social/` · **Needs to start:** M1, interfaces of M5, M13, M15 · **Needs to test in-game:** M5, M13, M15 · **Owner:**

- [ ] P3 · Sandbox: two test clients chatting and talking in a room
- [ ] P3 · Text chat: local, crew, cooperative channels
- [ ] P3 · Quick phrases (Malagasy, French)
- [ ] P3 · Reporting, muting, blocking, word filter
- [ ] P3 · Proximity voice chat on a separate voice server (e.g. LiveKit): opt-in, push-to-talk, low bitrate
- [ ] P3 · All player-written text validated, length-limited and shown as plain text only (1.18)

## M17. Cooperatives and progression
**Owns:** `shared/coops/`, `server/coops/`, `client/coops/`, `shared/skills/`, `client/skills/` · **Needs to start:** M1, interfaces of M6, M9, M15 · **Needs to test in-game:** M6, M9, M13, M15 · **Owner:**

- [ ] P3 · Sandbox: test cooperatives and players to try joining and line assignment
- [x] P1 · Cooperative house in the test city: free roam, join a cooperative, take a mission (loops on a line), mission card (design notes 1.21)
- [ ] P3 · Fictional cooperatives: joining, line assignment
- [ ] P3 · Line capacity rules (cap or spread players)
- [ ] P4 · Buying and owning buses, fleets
- [ ] P4 · Founding a cooperative
- [x] P4 · Skills: 72 skills (driver, receveur, cooperative), levels, paths, active loadout, capped totals, Training Center with a free test button (design notes 1.22)
- [ ] P4 · Skills on the server: training price, challenges, XP, persistence, respec (design notes 1.22)
- [ ] P4 · Skill totals applied in the game (fares, passengers, online wear) and synergies (offline wear done)

## M18. Membership and store
**Owns:** `shared/store/`, `server/store/`, `client/store/` · **Needs to start:** M1, interfaces of M15, M19 · **Needs to test in-game:** M13, M15, M19 · **Owner:**

- [ ] P4 · Sandbox: a test store with payments in test mode
- [ ] P4 · Free tier vs membership rules (1.2)
- [ ] P4 · Mobile money payments (MVola, Orange Money, Airtel Money), daily/weekly/monthly passes
- [ ] P4 · Payment security: confirm with the provider server-side, verify signed notifications, handle each payment ID once (1.18)
- [ ] P4 · Cosmetics store and earnable cosmetics

## M19. Liveries
**Owns:** `shared/livery/`, `server/livery/`, `client/livery/`, `tools/studio/livery/` · **Needs to start:** M1, interfaces of M4, M6 · **Needs to test in-game:** M3, M4, M6 · **Owner:**

- [x] P1 · Skins per livery slot (PBR and toon, data in `shared/data/livery/`), any vehicle fits through slot names or `materialSlots`; garage panel to pick one (`client/src/livery/`, UI in M13)
- [x] P1 · Skins synced online: every player sees each bus in its driver's skin (`server/src/livery/`)
- [ ] P4 · Sandbox: a bus preview page that stacks livery layers
- [ ] P4 · Layered livery recipes, combined into one texture on the phone (7.2)
- [ ] P4 · Signboard layer generated from line data
- [ ] P4 · Livery editor in the studio

## M20. City generation
**Owns:** `tools/citygen/`, `data/city/`, `shared/city/` · **Needs to start:** M1, M2 interfaces · **Needs to test in-game:** M3 or M22 (to view the result) · **Owner:**

- [x] P3 · Speed road: a 4 km straight reached by a circle in the test city, to try top speeds (`shared/src/city/speed-road.ts`)
- [x] P1 · Generated test city (seeded street grid, blocks, buildings, parks) to test driving in streets (`shared/src/city/`, opened by M4)
- [ ] P2 · Sandbox: generate a small test area and open it in a plain viewer
- [ ] P2 · Import roads, terrain, footprints and heights for one neighborhood (e.g. Analakely)
- [ ] P2 · Deterministic building looks from stable IDs + neighborhood styles, with overrides (7.3)
- [ ] P2 · Output chunk files for the client
- [ ] P4 · More neighborhoods, then the whole of Tana
- [ ] P5 · Other cities as zones (Toamasina, Fianarantsoa…)

## M21. Studio: map tools
**Owns:** `tools/studio/map/` · **Needs to start:** M1, interfaces of M6, M20 · **Needs to test in-game:** M6, M20 · **Owner:**

- [ ] P2 · Sandbox: the editors run on a small sample of map data
- [ ] P2 · Studio app shell with login and shared map component
- [ ] P2 · Road network editor: lanes, one-way, surface, lights, speed, turn restrictions (7.5)
- [ ] P2 · Line and route editor: create and edit lines, variants, routes and stops, overlap view, GeoJSON export (7.1)
- [ ] P2 · Verify the first real lines and stops on the ground

## M22. Studio: city tools
**Owns:** `tools/studio/city/` · **Needs to start:** M1, M20 interfaces · **Needs to test in-game:** M20 · **Owner:**

- [ ] P2 · Sandbox: the tools run on a small generated test area
- [ ] P2 · City viewer: fly through, inspect objects, per-chunk stats (7.6)
- [ ] P2 · Texture library: catalog, tags, photo-to-texture processing (7.4)
- [ ] P2 · City and building style editor: style zones, per-building overrides, landmarks (7.3)

## M23. Studio: operations tools
**Owns:** `tools/studio/ops/`, `server/admin/` · **Needs to start:** M1, M15 interfaces · **Needs to test in-game:** M5, M15 · **Owner:**

- [ ] P3 · Sandbox: the admin panel connected to a local test server
- [ ] P3 · Server admin panel: live map, moderation, cooperatives, live config edits
- [ ] P3 · Admin security: two-factor login, VPN or allowed addresses only, log of every admin action; freeze and roll-back tools (1.18)
- [ ] P4 · Passenger demand editor and heatmap
- [ ] P4 · Economy dashboard and simulator

## M24. Pipeline and test tools (command line)
**Owns:** `tools/assets/`, `tools/loadtest/` · **Needs to start:** M1, M5 interfaces · **Needs to test in-game:** M5 (load tester), M26 (asset checker) · **Owner:**

- [ ] P1 · Load tester: ~20 bot players with fake lag, packet loss and disconnects (7.8)
- [ ] P2 · Scale benchmark on the reference phone: ~5,000 NPC cars stepped as plain objects, typed arrays and a small ECS (e.g. bitECS), drawn instanced; synced entities per player Colyseus handles. Decides the shared vehicle store before M11 (1.19)
- [ ] P2 · Asset pipeline and budget checker: compression, size and triangle limits, fails the build (7.7)
- [ ] P3 · Load tests at scale

## M25. Platform and observability
**Owns:** `client/platform/`, `server/telemetry/` · **Needs to start:** M1, M2 interfaces · **Needs to test in-game:** M2 · **Owner:**

- [ ] P1 · Sandbox: a test page that caches files, triggers an error and checks the crash report arrives
- [ ] P1 · Browser caching of game files (service worker / PWA), small updates (1.14)
- [ ] P1 · Crash reports and basic analytics, light on data (1.15)
- [ ] P3 · Monitoring and alerts: error spikes, login spikes, unusual money movements (1.18)
- [ ] P5 · Android app with Capacitor

## M26. Art and assets
**Owns:** `assets/` (Blender sources, textures, models) · **Needs to start:** nothing · **Needs to test in-game:** M24 (budget checks), M3 (seen in game) · **Owner:**

- [ ] P2 · Photo shot list for the building kit, then the photo walk
- [ ] P2 · First modular building kit (one or two Tana styles)
- [ ] P2 · First baked lighting pass in Blender
- [ ] P3 · Fictional vehicle models: similar to real taxi-be, no brands or copied designs (1.13)
- [ ] P4 · Landmarks: the Rova, the train station, Analakely, Lake Anosy
- [ ] P5 · Optional HD texture packs

## M27. Business, legal and operations (not code)
**Owns:** `docs/credits.md`, business documents · **Needs to start:** nothing · **Needs to test in-game:** a playable MVP (for the closed test) · **Owner:**

- [ ] P1 · Closed test with real players on real phones
- [ ] P2 · Credits file filled in for all data used
- [ ] P4 · Company registration, merchant accounts for mobile money (1.13)
- [ ] P4 · Terms of service, privacy policy, data protection compliance
- [ ] P4 · Ping measurements per operator and final server host choice (1.3)
- [ ] P4 · DDoS protection in front of the game and API servers (1.18)
- [ ] P4 · External security review or penetration test of login, payments and admin
- [ ] P4 · Open beta

## M29. Studio: vehicle tools
**Owns:** `tools/studio/` (the Studio app shell, until another Studio tool exists) and `tools/studio/vehicles/` · **Needs to start:** M1, M4 interfaces (vehicle and interior data schemas) · **Needs to test in-game:** M4, M7, M8, M30 · **Owner:** MiradoRalafi

- [x] P1 · Bus interior editor: 3D preview of a vehicle model; draw the walkable floor, place doors, seats and standing spots (facing, fill order); save the vehicle's interior data (7.11; `pnpm studio`)
- [x] P1 · Checks before saving: spots on the floor, floor reachable from a door, no overlapping spots (plus seats within the receveur's reach, floor in one piece)
- [x] P1 · Interior data for the van (the first vehicle): made with the editor 2026-12-14 (center aisle, back door, 22 seats and 6 standing places); adjust it to the real cabin once the van has interior art (M30)

## M28. Taxi-brousse (later)
**Owns:** to define · **Needs to start:** M1, interfaces of M4, M20 · **Needs to test in-game:** M4, M20 · **Owner:**

- [ ] P5 · Intercity routes and the taxi-brousse career
