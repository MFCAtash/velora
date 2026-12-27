import { defineConfig, devices } from '@playwright/test';

/**
 * E2E scaffold. Requires Playwright browsers (`npx playwright install`) AND a live backend
 * (P0: PostgreSQL + `apply-migrations` + seed) for data assertions; `VITE_ENABLE_MOCKS=false`.
 * Not runnable in environments without browsers/network/PG. CI runs it after P0.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI
    ? [
        ['list'],
        ['html', { open: 'never', outputFolder: 'playwright-report/e2e' }],
        ['junit', { outputFile: 'test-results/e2e/junit.xml' }]
      ]
    : 'list',
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    // Use an installed Chrome when the Playwright browser download is unavailable
    // (for example in restricted regions). CI images normally keep the default.
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
  webServer: {
    command: 'pnpm exec vite --host 127.0.0.1',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: !process.env.CI,
    env: { VITE_ENABLE_MOCKS: 'false' },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
