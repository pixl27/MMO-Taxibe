# Core, server part (M2)

Server bootstrap. Overview of Core and how modules plug in: `shared/src/core/README.md`.

## What it does

1. **Environment:** loads the repo's `.env` if present (local development), then validates the variables (`env.ts`). Only secrets and machine settings go there; see `.env.example`.
2. **Config:** loads every `shared/config/{client,server}/*.json` and validates it against the modules' schemas. The server refuses to start on invalid config and lists every problem.
3. **Modules:** discovers every `server/src/<module>/module.ts` (no list to edit), orders them by `dependsOn`, calls `init(context)` on each, then `start()` on each.
4. **Shutdown:** on SIGINT/SIGTERM, calls `stop()` in reverse order. A module that hangs or fails doesn't block the others; after `server/core.shutdownTimeoutSeconds` the server stops anyway.

The context gives each module: all config, environment, event bus, room registry, scoped logger, seeded random numbers. The room registry only stores room definitions; Networking (M5) exposes them through Colyseus.

## Files

| File | What it does |
|---|---|
| `bootstrap.ts` | `startServer()` |
| `server-module.ts` | `defineServerModule`, `ServerModule`, `ServerContext` |
| `discover.ts` | Finds `module.ts` files |
| `env.ts` | Environment variable schema and loading |
| `rooms.ts` | Room registry |
| `sandbox.ts` | Sandbox script |

## Sandbox

```
pnpm --filter @taxibe/server sandbox:core
```

Starts the bootstrap with two test modules and prints: start order (dependency first), a config value, seeded random numbers, an event between the modules, a registered room, then a clean stop in reverse order.

## Tests

```
pnpm --filter @taxibe/server test
```
