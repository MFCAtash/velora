import { defineConfig, devices } from '@playwright/test';

/** axe-core checks against the built Storybook (`pnpm run build-storybook`). */
export default defineConfig({
  testDir: './quality-tests',
  testMatch: /[\\/]storybook-(a11y|button|skeleton|forms|controls|experience-primitives)\.spec\.ts$/,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI
    ? [
        ['list'],
        ['html', { open: 'never', outputFolder: 'playwright-report/storybook' }],
        ['junit', { outputFile: 'test-results/storybook/junit.xml' }]
      ]
    : 'list',
  use: {
    baseURL: 'http://127.0.0.1:6007',
    viewport: { width: 1280, height: 900 },
    colorScheme: 'dark',
    reducedMotion: 'reduce',
    trace: 'on-first-retry',
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}
  },
  webServer: {
    command: 'pnpm run build-storybook && node scripts/serve-storybook.mjs 6007',
    url: 'http://127.0.0.1:6007/index.json',
    reuseExistingServer: !process.env.CI,
    timeout: 300_000
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } } }]
});