# Core (M2)

The building blocks every other module uses. Core is the one shared hotspot: changes to its interfaces are agreed with its owner first (see `docs/roadmap.md`).

Core has three parts:

| Folder | Contents |
|---|---|
| `shared/src/core/` | Config keys and reader, translations, event bus, seeded random numbers, module ordering, logger (this README) |
| `client/src/core/` | App shell, game loop, asset loader, bundled config and translations |
| `server/src/core/` | Bootstrap, environment variables, module discovery, room registry |

## How a feature module plugs in

1. **Register the module.** Add `client/src/<module>/module.ts` and/or `server/src/<module>/module.ts` with `export default defineClientModule({...})` / `defineServerModule({...})`. Core discovers it automatically, with no list to edit. Declare `dependsOn: ['other-module']` if it needs another module initialized first.
2. **Use the context.** `init(context)` receives config, translations (client), events, assets (client), rooms (server), a scoped logger and a seeded random generator.
3. **Add config.** Write the schema in `shared/src/<module>/config.schema.ts` (export `configSchemas`), the key in `shared/src/<module>/config.ts` (`configKey<Type>('server', 'police')`), and the values in `shared/config/server/police.json` (or `client/`). Read with `context.config.get(policeConfig)`.
4. **Add text.** Write `shared/i18n/<module>/mg.json` and `fr.json` (same keys). Use `context.i18n.t('<module>.<key>', { name: value })`.
5. **Talk to other modules with events.** Define `export const busFull = defineEvent<{ busId: string }>('crew.busFull')` in your public `index.ts`; others use `events.on(busFull, ...)`.

## Content data files (rule 10)

Content such as lines lives in `shared/data/<module>/*.json`. The module exports `dataSchemas` from `shared/src/<module>/data.schema.ts` (`defineDataSchema`): a schema per file name (`'*'` for all other files), the required files, and an optional cross-file `check`. `pnpm validate` checks every folder (and flags folders without a schema); the server loads a module's files with `loadModuleData('<module>')` from `@taxibe/shared/node`, which throws on any problem.

## Config: client and server sides

- `shared/config/client/*.json` is bundled into the game client and is also readable by the server.
- `shared/config/server/*.json` never leaves the server. Hidden values (e.g. bribe odds) go here.
- Every file needs a schema and every schema needs a file; values are checked against their schema by `pnpm validate` (CI) and by the server at startup. The client doesn't ship Zod: it only imports config *types* (ESLint enforces this).

## Package entry points

| Import | For | Contents |
|---|---|---|
| `@taxibe/shared` | Everyone, including the client | Everything in this folder (no Zod, no Node APIs) |
| `@taxibe/shared/schema` | Schemas, server, tools (client: `import type` only) | Zod (`z`), `defineConfigSchema`, `parseWith` |
| `@taxibe/shared/node` | Server and tools only | Loading config and translation files, `validateSharedData` |

## Files

| File | What it does |
|---|---|
| `config-reader.ts` | `configKey`, `createConfigReader` (values frozen at runtime) |
| `config.ts`, `config.schema.ts` | Core's own config: `client/loop`, `client/i18n`, `server/core` |
| `i18n.ts` | Translator with fallback language and `{placeholders}`, translation validation |
| `events.ts` | Typed event bus; a failing listener doesn't stop the others |
| `random.ts` | Seeded random numbers (`createRng(seed)`, `rng.fork(label)`) |
| `modules.ts` | Dependency ordering of modules, with clear errors for cycles and unknown ids |
| `logger.ts` | Leveled, scoped logger |
| `node/` | Reading and validating files from disk (Node only) |

## Testing

```
pnpm --filter @taxibe/shared test
pnpm validate
```

Sandboxes: the client sandbox page (`client/src/core/sandbox/`) and the server sandbox script (`server/src/core/sandbox.ts`); see their READMEs.
