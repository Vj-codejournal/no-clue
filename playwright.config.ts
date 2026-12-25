import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import { ADMIN_PASSWORD } from './e2e/site.ts';

const PORT = 8799;
const phone = { viewport: { width: 390, height: 844 } };

// The phone and the laptop run in every browser when ALL_BROWSERS is set (CI does).
const everywhere = [
  { name: 'iphone', use: { ...devices['iPhone 15'], ...phone } },
  { name: 'firefox', use: { ...devices['Desktop Firefox'], viewport: { width: 1440, height: 900 } } },
];

export default defineConfig({
  testDir: './e2e',
  // The tests share one server and one trip, so they take turns.
  workers: 1,
  timeout: 45_000,
  retries: process.env['CI'] ? 1 : 0,
  forbidOnly: Boolean(process.env['CI']),
  reporter: process.env['CI'] ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure', locale: 'en-IN', timezoneId: 'Asia/Kolkata' },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'], ...phone } },
    { name: 'laptop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    ...(process.env['ALL_BROWSERS'] ? everywhere : []),
  ],
  // The real server with the built site, on a new, empty database.
  webServer: {
    command: 'npm run build && node apps/api/src/server.ts',
    url: `http://localhost:${PORT}/api/health`,
    timeout: 120_000,
    env: {
      PORT: String(PORT),
      DATABASE_URL: process.env['E2E_DATABASE_URL'] ?? '',
      DATA_DIR: mkdtempSync(join(tmpdir(), 'noklu-e2e-')),
      ADMIN_PASSWORD,
      SESSION_SECRET: 'only-for-tests-only-for-tests-only-for-tests',
      STARTING_PREORDERS: '640',
      // Lets each test come from its own address, so they don't use up each other's request limits.
      TRUST_PROXY: '1',
      LOG_LEVEL: 'warn',
    },
  },
});
