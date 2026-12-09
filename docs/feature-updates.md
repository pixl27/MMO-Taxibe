# Feature updates

A log of every added, modified or removed feature, newest first.

## How to add an entry

- One entry per change, written in the same commit as the change.
- A commit can't contain its own ID, so write `Commit: pending` when you add the entry. Then, in the next commit, replace `pending` with the short ID (`git log --oneline`) of the commit that made the change.
- **Author** is the git account name of the person who made the change (`git config user.name`). When an AI made the change for someone, write that person's account and add "(with Claude)" or the AI's name.
- Type is one of **Added**, **Modified**, **Removed**.
- Say what changed from a user's or developer's point of view, and which modules or files it touches.

Template:

```markdown
### YYYY-MM-DD: Short title
- **Type:** Added | Modified | Removed
- **Commit:** pending
- **Author:** git account name
- **Area:** module or folder
- **What changed:** one or two sentences.
```

---

## Log

### 2026-12-09: Repository setup (M1)
- **Type:** Added
- **Commit:** pending
- **Author:** MiradoRalafi (with Claude)
- **Area:** repo root, `shared/`, `client/`, `server/`, `tools/gdd/`, `.github/`
- **What changed:** pnpm workspace with `@taxibe/shared`, `@taxibe/client` (Vite), `@taxibe/server` (TypeScript run directly on Node 24) and `@taxibe/tool-gdd`; shared TypeScript config; ESLint (with the rule that `shared/` can't import other packages) and Prettier; Vitest in every package; `.gitattributes`, `.editorconfig`, `.env.example`; server Dockerfile and `compose.yaml`; GitHub Actions CI (a `check` job, and a `docker` job that builds the server image with Docker Compose and checks the container starts) and Dependabot; root README. New commands: `pnpm check`, `pnpm dev:client`, `pnpm dev:server`, `pnpm gdd`.

### 2026-12-09: Game design document generator
- **Type:** Added
- **Commit:** 59a5875
- **Author:** MiradoRalafi (with Claude)
- **Area:** `tools/gdd/`, `docs/`
- **What changed:** Design notes (`docs/design-notes.md`) as the design source of truth, and a script that generates the Word game design document (`docs/MMO-Taxibe-GDD.docx`) with `npm run build` in `tools/gdd`.
