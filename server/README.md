# @taxibe/server

The authoritative game server: Node.js with Colyseus. It runs the simulation, validates every player input and owns all game state (CLAUDE.md rules 16–18).

Node 24 runs the TypeScript sources directly (type stripping), so there is no build step. This means only TypeScript syntax that can be erased is allowed (no `enum`, no `namespace`, no parameter properties); `tsconfig.base.json` enforces it with `erasableSyntaxOnly`.

## Rules

- Code is split into feature modules: `src/<module>/`, each with its own `index.ts` (rule 8).
- Never trust the client; validate and rate-limit every input (rules 16 and 18).
- Tunable values come from `shared/config/`, never from code (rule 11). Secrets and machine settings come from `.env` (rule 19; see `.env.example`).

## Layout

| Path | Contents |
|---|---|
| `src/index.ts` | Entry point: starts Core's bootstrap |
| `src/core/` | Core (M2): bootstrap, environment, module discovery, room registry. See its README |
| `src/networking/` | Networking (M5): Colyseus server, test room. See its README |
| `src/<module>/` | One folder per feature module, registered by its `module.ts` |
| `test/` | Package-level tests |
| `Dockerfile` | Container image (also runs locally with Docker Compose from the repo root) |

## Commands

Run from the repo root:

```
corepack pnpm dev:server       # restarts on file changes
corepack pnpm --filter @taxibe/server start
corepack pnpm --filter @taxibe/server typecheck
corepack pnpm --filter @taxibe/server test
docker compose up --build      # run in a container (needs Docker)
```

CI's `docker` job builds the image and checks the container starts on every push, so the Docker files stay tested even without Docker installed locally.

## Status

Core (M2) and Networking (M5) are in place: the server validates its config and serves the test room on port 2567 (or `SERVER_PORT`) until stopped with Ctrl+C. Sandboxes: `pnpm --filter @taxibe/server sandbox:core` and `sandbox:networking`.
