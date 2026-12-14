// Runs the tests of every workspace package from the repo root (`pnpm test`).
// Each package also has its own vitest config, so `pnpm test` works inside a package too.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: ['shared', 'client', 'server', 'tools/assets', 'tools/studio'],
  },
});
