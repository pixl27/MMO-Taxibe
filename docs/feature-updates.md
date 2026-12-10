# Feature updates

A log of every added, modified or removed feature, newest first.

## How to add an entry

- One entry per change, written in the same commit as the change.
- A commit can't contain its own ID, so write `Commit: pending` when you add the entry. Then, in the next commit, replace `pending` with the short ID (`git log --oneline`) of the commit that made the change.
- **Author** is the git account name of the person who made the change (`git config user.name`). When an AI made the change for someone, write that person's account and add "(with Claude)" or the AI's name.
- Type is one of **Added**, **Modified**, **Removed**.
- Say what changed from a user's or developer's point of view, and which modules or files it touches.

Template:

```markdown
### YYYY-MM-DD: Short title
- **Type:** Added | Modified | Removed
- **Commit:** pending
- **Author:** git account name
- **Area:** module or folder
- **What changed:** one or two sentences.
```

---

## Log

### 2026-12-10: Passenger NPCs (M7)
- **Type:** Added
- **Commit:** 51e9f1e (Networking part: ce8ece2, Lines part: abf87d6)
- **Author:** MiradoRalafi (with Claude)
- **Area:** `shared/src/passengers/`, `server/src/passengers/`, `client/src/passengers/`, `shared/config/client/passengers.json`; Lines: world origin and map-to-meters conversion (`shared/config/client/lines.json`); Networking: world features (other modules add state and per-step logic to the world room) and the client `roomJoined` event
- **What changed:** Passengers appear along test line 0 Mena (at stops or anywhere on the route), board a bus that stops next to them with room, ask to stop near their destination and get off when the bus stops there (or at the next stop if it drives past). Each rider is paid or unpaid, ready for fare collection (M8); server events for boarding, stop requests, getting off and giving up. Until real buses exist, every player is a bus of line 0 Mena. Sandbox: `/src/passengers/sandbox/index.html`, offline with a scripted bus or online with your own dot.

### 2026-12-10: Networking (M5)
- **Type:** Added
- **Commit:** a1a28ca (Core part: 1f67c3e)
- **Author:** MiradoRalafi (with Claude)
- **Area:** `shared/src/networking/`, `server/src/networking/`, `client/src/networking/`, `shared/config/*/network.json`, `shared/i18n/networking/`; Core: modules loaded at client start, `MS_PER_SECOND`
- **What changed:** Colyseus game server with one test room (about 20 players): authoritative fixed step (30/s), state sent 10 times per second, two-byte inputs, clamped and rate-limited. Simple test login (validated player name). Client prediction of the own player with smooth server corrections; other players interpolated. Dropped players keep their seat for 60 s and the client reconnects on its own. Connection events for other modules on both sides. The game page reaches the server under `/net` on its own origin (HTTPS → WSS). Sandboxes: a browser page with dots, and a headless script with two bots, lag and a dropped connection. Tests cover the protections (rate limit, message size, input bounds, seat timeout). CI's Docker job now checks that the server answers on its port, not only that the container runs.

### 2026-12-09: Lines and routes data (M6), data files in Core
- **Type:** Added
- **Commit:** e9016b8
- **Author:** MiradoRalafi (with Claude)
- **Area:** `shared/src/lines/`, `shared/data/lines/`, `shared/i18n/lines/`, `shared/src/core/node/data-files.ts`
- **What changed:** Line families and variants with marks from a data registry (suffix, color, branch symbol), stops and routes, all schema-validated with cross-file checks. Display names and signboard parts are generated from the registry; unknown mark types are kept as text. MVP test circuit: line 0, variants 0 Mena and 0 Manga. Core can now validate any module's content files (`shared/data/<module>/`, schemas in `data.schema.ts`), in `pnpm validate` and when loaded. Sandbox: `pnpm --filter @taxibe/shared sandbox:lines`.

### 2026-12-09: Core (M2)
- **Type:** Added
- **Commit:** f09d4b4
- **Author:** MiradoRalafi (with Claude)
- **Area:** `shared/src/core/`, `client/src/core/`, `server/src/core/`, `shared/config/`, `shared/i18n/`
- **What changed:** The framework every module builds on. Modules register with a `module.ts` file and are discovered and started in dependency order. Config in `shared/config/client|server/*.json`, validated against Zod schemas (`pnpm validate`, CI, server startup); client config bundled without Zod. Translations in Malagasy and French with fallback and placeholders. Typed event bus, seeded random numbers, logger. Client: app shell, fixed-timestep game loop, asset loader. Server: environment validation, bootstrap with clean shutdown, room registry. Sandboxes for both sides, 64 tests.

### 2026-12-09: CI runs once per change; TypeScript 7 updates held back
- **Type:** Modified
- **Commit:** 6e0b970
- **Author:** MiradoRalafi (with Claude)
- **Area:** `.github/`
- **What changed:** CI now runs on pushes to `main` and on pull requests, instead of on every branch push too, so each pull request runs it once instead of twice. Dependabot no longer proposes TypeScript major updates (7.x) until typescript-eslint supports them.

### 2026-12-09: Repository setup (M1)
- **Type:** Added
- **Commit:** 925cdb6
- **Author:** MiradoRalafi (with Claude)
- **Area:** repo root, `shared/`, `client/`, `server/`, `tools/gdd/`, `.github/`
- **What changed:** pnpm workspace with `@taxibe/shared`, `@taxibe/client` (Vite), `@taxibe/server` (TypeScript run directly on Node 24) and `@taxibe/tool-gdd`; shared TypeScript config; ESLint (with the rule that `shared/` can't import other packages) and Prettier; Vitest in every package; `.gitattributes`, `.editorconfig`, `.env.example`; server Dockerfile and `compose.yaml`; GitHub Actions CI (a `check` job, and a `docker` job that builds the server image with Docker Compose and checks the container starts) and Dependabot; root README. New commands: `pnpm check`, `pnpm dev:client`, `pnpm dev:server`, `pnpm gdd`.

### 2026-12-09: Game design document generator
- **Type:** Added
- **Commit:** 59a5875
- **Author:** MiradoRalafi (with Claude)
- **Area:** `tools/gdd/`, `docs/`
- **What changed:** Design notes (`docs/design-notes.md`) as the design source of truth, and a script that generates the Word game design document (`docs/MMO-Taxibe-GDD.docx`) with `npm run build` in `tools/gdd`.
