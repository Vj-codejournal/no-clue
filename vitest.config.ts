import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/*/test/**/*.test.ts', 'apps/*/test/**/*.test.ts'],
    // The first test in a file starts a database.
    hookTimeout: 30_000,
    testTimeout: 15_000,
  },
});
