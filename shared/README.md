# @taxibe/shared

Code and data used by both the client and the server (and by tools): types, data schemas, config files, translations and game rules. Anything that must give the same answer on the phone and on the server lives here.

## Rules

- `shared/` never imports from `client/`, `server/` or `tools/` (CLAUDE.md rule 8). ESLint enforces this.
- Code is split into feature modules: `src/<module>/`, each with its own `index.ts`. Other modules import only from that `index.ts`.
- Tunable values go in `config/client/` or `config/server/` (one JSON file per domain, schema in the module's `src/<module>/config.schema.ts`), never in code (rule 11).
- Player-facing text goes in `i18n/<module>/mg.json` and `fr.json` (rule 21).
- The game client imports only `@taxibe/shared` at runtime; `@taxibe/shared/schema` (Zod) is type-only there, and `@taxibe/shared/node` is server/tools only. ESLint enforces it.

## Layout

| Path | Contents |
|---|---|
| `src/index.ts` | Package entry point |
| `src/core/` | Core (M2): config, translations, events, random numbers, module ordering, logger. See its README |
| `src/<module>/` | One folder per feature module |
| `src/schema.ts`, `src/node.ts` | Entry points `@taxibe/shared/schema` and `@taxibe/shared/node` |
| `src/lines/` | Lines and routes (M6). See its README |
| `src/networking/` | Networking (M5): wire formats, events, network config. See its README |
| `config/client/`, `config/server/` | Config values, one JSON file per domain |
| `data/<module>/` | Content data files (lines…), schemas in `src/<module>/data.schema.ts` |
| `i18n/<module>/` | Translations, one file per language |
| `scripts/validate.ts` | `pnpm validate`: checks all config and translations |
| `test/` | Package-level tests |

## Commands

Run from the repo root:

```
corepack pnpm --filter @taxibe/shared typecheck
corepack pnpm --filter @taxibe/shared test
corepack pnpm validate                          # config, translations and data
corepack pnpm --filter @taxibe/shared sandbox:lines
```

## Status

Core (M2) in place. Run `pnpm validate` after changing any config or translation file.
