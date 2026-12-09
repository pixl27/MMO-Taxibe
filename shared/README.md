# @taxibe/shared

Code and data used by both the client and the server (and by tools): types, data schemas, config files, translations and game rules. Anything that must give the same answer on the phone and on the server lives here.

## Rules

- `shared/` never imports from `client/`, `server/` or `tools/` (CLAUDE.md rule 8). ESLint enforces this.
- Code is split into feature modules: `src/<module>/`, each with its own `index.ts`. Other modules import only from that `index.ts`.
- Tunable values go in `config/` (one file per domain), never in code (rule 11). Added by Core (M2).

## Layout

| Path | Contents |
|---|---|
| `src/index.ts` | Package entry point |
| `src/<module>/` | One folder per feature module (none yet) |
| `test/` | Package-level tests |

## Commands

Run from the repo root:

```
corepack pnpm --filter @taxibe/shared typecheck
corepack pnpm --filter @taxibe/shared test
```

## Status

Skeleton only (M1). Core (M2) adds config loading, translations, schema validation and seeded random numbers.
