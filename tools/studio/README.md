# Taxi-be Studio

The internal web app whose tools save game **data**, not art (design notes 7). One tool so far:

| Tool | Folder | Module |
|---|---|---|
| Bus interior editor | `vehicles/` | M29 |

```
corepack pnpm studio
```

This opens http://localhost:5174. Run it only on your own machine: its dev server reads and writes `shared/data/`.

- **Models** come from the game client's `client/public/` folder, so the Studio shows exactly what players download.
- **API:** the dev server answers under `/api/` (Vite plugins in each tool's `node/` folder). Every write is validated with the shared schemas before it touches a file.
- **Later:** a menu in `main.ts` when a second tool exists, a login and hosting (design notes 7).

Tests: `corepack pnpm vitest run --project tool-studio` (also part of `pnpm test`).
