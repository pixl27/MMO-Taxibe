import { defineConfig } from 'vite';
import { interiorFilesPlugin } from './vehicles/node/interior-files.ts';

// Taxi-be Studio (design notes 7): a local dev server only. Models come from the game client's
// public folder, so the Studio shows exactly what players download. The /api/ routes read and
// write shared/data/ (validated), so run it only on your own machine.
export default defineConfig({
  publicDir: '../../client/public',
  server: { port: 5174, strictPort: true, host: 'localhost' },
  plugins: [interiorFilesPlugin()],
});
