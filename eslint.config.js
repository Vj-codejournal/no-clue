import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores(['**/dist', '**/dist-demo', '**/dist-pages', 'playwright-report', 'test-results', '.data']),
  js.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      // Fastify's route handlers and plugins may be async without awaiting.
      '@typescript-eslint/require-await': 'off',
    },
  },
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, jsxA11y.flatConfigs.recommended],
    languageOptions: { globals: globals.browser },
  },
  {
    // The server is the only place that talks to the database.
    files: ['apps/web/src/**', 'packages/**'],
    rules: { 'no-restricted-imports': ['error', { patterns: ['@by/api', '**/apps/api/**', 'node:*', 'pg'] }] },
  },
  {
    // The design system knows nothing about this shop: props in, callbacks out.
    files: ['apps/web/src/ui/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { regex: '^\\.\\./', message: 'ui/ parts take what they need as props.' },
            { regex: '^(@by/|@tanstack/|react-router|node:)', message: 'ui/ parts do not fetch, route or know the shop.' },
          ],
        },
      ],
    },
  },
  // Playwright reads which fixtures a function needs from its first argument, even when it needs none.
  { files: ['e2e/**'], rules: { 'no-empty-pattern': 'off' } },
  { files: ['*.js'], languageOptions: { globals: globals.node } },
]);
