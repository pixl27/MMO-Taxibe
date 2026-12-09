import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    // Modern browsers only: smaller output. Matches the TypeScript target.
    target: 'es2023',
  },
});
