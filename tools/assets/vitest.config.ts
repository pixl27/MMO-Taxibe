import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'tool-assets',
    include: ['*.test.ts'],
  },
});
