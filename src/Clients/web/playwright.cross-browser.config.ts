import { defineConfig, devices } from '@playwright/test';

/**
 * Cross-browser smoke gate (Chromium + Firefox + WebKit) against deterministic MSW data.
 * Keeps pixel-baseline visual specs in playwright.quality.config.ts (platform/browser-specific),
 * while this config proves the RTL/LTR shell, navigation and core route rendering work in all
 * three engines. Run: `pnpm --dir src/Clients/web run test:cross-browser`.
 */
export default defineConfig({
  testDir: './quality-tests',
  testMatch: /[\\/]cross-browser\.spec\.ts$/,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI
    ? [
        ['list'],
        ['html', { open: 'never', outputFolder: 'playwright-report/cross-browser' }],
        ['junit', { outputFile: 'test-results/cross-browser/junit.xml' }]
      ]
    : 'list',
  use: {
    baseURL: 'http://127.0.0.1:5175',
    viewport: { width: 1280, height: 900 },
    colorScheme: 'dark',
    reducedMotion: 'reduce',
    locale: 'en-US',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure'
  },
  webServer: {
    command: 'pnpm exec vite --host 127.0.0.1 --port 5175 --strictPort',
    url: 'http://127.0.0.1:5175',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: { VITE_ENABLE_MOCKS: 'true' }
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } }
  ]
});
