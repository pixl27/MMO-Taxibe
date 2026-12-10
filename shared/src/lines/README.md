# Lines and routes data (M6)

Line families, their variants, stops and routes, and the names shown to players (design-notes 1.1). Everything else refers to a route by its **variant ID** (e.g. `0-mena`), never by its number.

## Data

| File | Contents |
|---|---|
| `shared/data/lines/mark-types.json` | Mark type registry: `suffix` (text), `color` (choice: mena, manga), `branch` (symbol) |
| `shared/data/lines/<family>.json` | One line family: designation (text, e.g. `"147"`, `"E"`) and its variants (marks, cooperative, fare in whole ariary, bus cap, stops, route) |
| `shared/i18n/lines/mg.json`, `fr.json` | Labels of mark types (`lines.markTypes.<key>`) and choice values (`lines.marks.<key>.<value>`) |

Current data: line `0`, the fictional MVP test circuit, with variants `0 Mena` and `0 Manga` (opposite directions).

**Adding a kind of variant mark** (e.g. a night service): add an entry to `mark-types.json` and its labels to both translation files. No code change.

**Adding a line:** add `shared/data/lines/<id>.json` (file name = family `id`) and run `pnpm validate`. In Phase 2 this data comes from the route editor (M21).

## Checks

Per file (schemas in `data.schema.ts`) and across files: unique variant IDs everywhere, file name matches the family id, known mark types and allowed values, no two variants of one family with the same marks, unique stop IDs per variant. Not checked yet: whether stops lie on the route (the route editor will snap them).

## Interface (`index.ts`, client-safe)

| Export | What it does |
|---|---|
| Types `LineFamily`, `LineVariant`, `MarkTypeRegistry`, `Stop`, `Route`… | From the schemas, type-only (no Zod in the client) |
| `linesFromFiles(files)` | Builds `LinesData` from validated files |
| `allVariants(data)`, `findVariant(data, id)` | Lookups |
| `variantParts(family, variant, registry, translate?)` | Signboard parts in display order, with colors for choice values; unknown marks last, `known: false` |
| `variantDisplayName(...)` | E.g. `147 D Mena` |
| `markTypeKey`, `markValueKey` | Translation keys |
| `distanceMeters`, `drivenPath`, `routeLengthMeters` | Route geometry |
| `toLocalMeters(position, origin)`, `linesConfig` | Map coordinates to game meters (x east, z north) around the world origin in `shared/config/client/lines.json` (MVP: the first stop of line 0, where players spawn) |

Loading on the server or in tools: `linesFromFiles(await loadModuleData('lines'))` (from `@taxibe/shared/node`). How the client gets line data is decided with Networking (M5) / Rendering (M3).

## Sandbox and tests

```
pnpm --filter @taxibe/shared sandbox:lines
pnpm --filter @taxibe/shared test
pnpm validate
```

The sandbox validates the real data and prints each variant's display name and signboard parts in both languages, then each route's kind, length, fare, bus cap and stops.
