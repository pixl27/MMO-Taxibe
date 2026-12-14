// ESLint configuration for the whole repo (flat config).
// Formatting is left to Prettier; ESLint checks code quality and module boundaries.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';

export default tseslint.config(
  {
    ignores: ['**/node_modules/', '**/dist/', '**/coverage/'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,

  // Browser code. Zod (schemas) and Node-only code must not reach the phone download:
  // the client may import schema *types* only, and never the Node entry point.
  {
    files: ['client/**/*.ts'],
    languageOptions: { globals: globals.browser },
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@taxibe/shared/schema',
              allowTypeImports: true,
              message:
                'The client may only `import type` from schemas (keeps Zod out of the bundle).',
            },
            {
              name: 'zod',
              allowTypeImports: true,
              message: 'The client may only `import type` from Zod (keeps it out of the bundle).',
            },
            {
              name: '@taxibe/shared/node',
              message: 'Node-only code; not available in the browser.',
            },
          ],
        },
      ],
    },
  },

  // Node code: server, tools, shared's Node-only parts, root config files
  {
    files: [
      'server/**/*.ts',
      'tools/**/*.{js,ts}',
      'shared/scripts/**/*.ts',
      'shared/src/**/node/**/*.ts',
      '*.{js,ts}',
    ],
    languageOptions: { globals: globals.node },
  },

  // Taxi-be Studio runs in the browser, except its Vite config and node/ folders
  {
    files: ['tools/studio/**/*.ts'],
    ignores: ['tools/studio/*.config.ts', 'tools/studio/**/node/**'],
    languageOptions: { globals: globals.browser },
  },

  // The GDD generator is a CommonJS script
  {
    files: ['tools/gdd/**/*.js'],
    languageOptions: { sourceType: 'commonjs' },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },

  // Rule 8: shared/ never imports from the other packages
  {
    files: ['shared/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@taxibe/client*', '@taxibe/server*', '@taxibe/tool-*'],
              message: 'shared/ must not depend on client, server or tools (CLAUDE.md rule 8).',
            },
          ],
        },
      ],
    },
  },
);
