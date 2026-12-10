# Core, client part (M2)

App shell for the browser. Overview of Core and how modules plug in: `shared/src/core/README.md`.

## What it does

- **Discovers modules:** every `client/src/<module>/module.ts` (found at build time, no list to edit), loaded when `startClient()` runs (not at import time, which would be a circular import with Core's `index.ts`), ordered by `dependsOn`.
- **Gives each module a context:** config (bundled from `shared/config/client/`), translator (bundled from `shared/i18n/`), event bus, asset loader, scoped logger, seeded random numbers, root element.
- **Runs the game loop:** fixed-timestep `fixedUpdate(stepSeconds)` at `client/loop.fixedStepsPerSecond`, then `frame(frameSeconds, alpha)` once per browser frame. Long stalls are clamped to `client/loop.maxFrameSeconds`.
- **Loads assets:** `assets.load(url)` downloads each URL once and reports progress. JSON and `.bin` are built in; other modules register formats with `assets.registerFormat(ext, parser)` (e.g. Rendering, M3, for glTF and KTX2).

Rendering (scene, camera, renderer) is not part of Core: it belongs to M3.

## Files

| File | What it does |
|---|---|
| `app.ts` | `startClient()`: discovery, contexts, loop |
| `client-module.ts` | `defineClientModule`, `ClientModule`, `ClientContext` |
| `loop.ts` | Fixed-step loop and its animation-frame driver |
| `assets.ts` | Asset loader |
| `bundled-data.ts` | Config and translations bundled at build time |
| `sandbox/` | Sandbox page |

## Sandbox

```
pnpm dev:client
```

Then open http://localhost:5173/src/core/sandbox/index.html. It runs the app shell with a test module and shows: translations in both languages (buttons switch them), config values, steps and frames per second (steps should be ≈ 30/s), events and seeded random numbers (always the same five numbers). A browser tab in the background pauses its animation frames, so keep it in front.

## Tests

```
pnpm --filter @taxibe/client test
```
