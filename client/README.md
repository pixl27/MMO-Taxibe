# @taxibe/client

The game client. It runs in PC and mobile browsers (Three.js, Rapier, HTML/CSS UI) and is built with Vite.

## Rules

- Code is split into feature modules: `src/<module>/`, each with its own `index.ts` (CLAUDE.md rule 8).
- No player-facing text in code: all text goes through the translations (rule 21).
- Target: low-end Android phones on expensive mobile data (rule 3).

## Layout

| Path | Contents |
|---|---|
| `index.html` | Page that loads the game |
| `src/main.ts` | Entry point: starts Core's app shell |
| `src/core/` | Core (M2): app shell, game loop, asset loader. See its README |
| `src/networking/` | Networking (M5): connection, prediction. See its README |
| `src/<module>/` | One folder per feature module, registered by its `module.ts` |
| `test/` | Package-level tests |

## Commands

Run from the repo root:

```
corepack pnpm dev:client       # dev server with hot reload, http://localhost:5173
corepack pnpm build:client     # production build into client/dist
corepack pnpm --filter @taxibe/client typecheck
corepack pnpm --filter @taxibe/client test
```

## Status

Core's app shell (M2) is in place; the game page stays blank until Rendering (M3) adds the first scene. Sandboxes (with `pnpm dev:client` running): Core at http://localhost:5173/src/core/sandbox/index.html, Networking at http://localhost:5173/src/networking/sandbox/index.html (also needs the game server). In development, Vite forwards `/net` to the local game server.
