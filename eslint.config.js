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

  // Browser code
  {
    files: ['client/**/*.ts'],
    languageOptions: { globals: globals.browser },
  },

  // Node code: server, tools, root config files
  {
    files: ['server/**/*.ts', 'tools/**/*.{js,ts}', '*.{js,ts}'],
    languageOptions: { globals: globals.node },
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
