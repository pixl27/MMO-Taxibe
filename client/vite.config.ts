import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// The game reaches the server under a path of its own origin (client/network.json "path"), so
// HTTPS on the page also covers the WebSocket. In development, Vite forwards that path to the
// local game server (SERVER_PORT, or server/network.json "defaultPort"); in production the
// reverse proxy does the same.
function readJson(relativePath: string): Record<string, unknown> {
  return JSON.parse(readFileSync(new URL(relativePath, import.meta.url), 'utf8')) as Record<
    string,
    unknown
  >;
}
const networkPath = readJson('../shared/config/client/network.json')['path'] as string;
const serverPort =
  process.env['SERVER_PORT'] ||
  String(readJson('../shared/config/server/network.json')['defaultPort']);

export default defineConfig({
  build: {
    // Modern browsers only: smaller output. Matches the TypeScript target.
    target: 'es2023',
  },
  server: {
    proxy: {
      [networkPath]: {
        target: `http://localhost:${serverPort}`,
        ws: true,
        rewrite: (path) => path.slice(networkPath.length) || '/',
      },
    },
  },
});
