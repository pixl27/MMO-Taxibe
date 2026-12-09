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
| `src/main.ts` | Entry point (replaced by Core's app shell, M2) |
| `src/<module>/` | One folder per feature module (none yet) |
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

Skeleton only (M1): the page loads but shows nothing yet. Core (M2) adds the app shell; Rendering (M3) adds the first scene.
