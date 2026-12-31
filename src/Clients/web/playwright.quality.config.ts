import { defineConfig, devices } from '@playwright/test';

/**
 * Frontend quality suite against MSW mock data. This is intentionally separate
 * from the real-API E2E config: it must run without PostgreSQL or a backend.
 * - Visual baselines: fixed obsidian theme, Persian RTL home, reduced motion.
 * - Accessibility: axe-core on key routes (zero serious/critical).
 * - View Transitions: gated by support + `prefers-reduced-motion`.
 */
export default defineConfig({
  testDir: './quality-tests',
  testMatch: /[\\/](visual|route-a11y|keyboard-a11y|view-transition|contrast|print|admin-console|admin-publication|admin-content|admin-cockpit|admin-seller|experience|onboarding|toast|button-state|skeleton|forms|experience-primitives|search-command|structured-search|compare-share|identity|content-flags|media-metadata|decision-tools|market-pulse|seller|phase2-account|phase2-cart|phase2-payments|phase2-load-more|phase2-sharing)\.spec\.ts$/,
  timeout: 60_000,
  expect: {
    timeout: 10_000,
    toHaveScreenshot: {
      animations: 'disabled',
      caret: 'hide',
      scale: 'css',
      maxDiffPixelRatio: 0.02
    }
  },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI
    ? [
        ['list'],
        ['html', { open: 'never', outputFolder: 'playwright-report/quality' }],
        ['junit', { outputFile: 'test-results/quality/junit.xml' }]
      ]
    : 'list',
  use: {
    baseURL: 'http://127.0.0.1:5175',
    viewport: { width: 1280, height: 900 },
    colorScheme: 'dark',
    reducedMotion: 'reduce',
    locale: 'en-US',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}
  },
  webServer: {
    command: 'pnpm exec vite --host 127.0.0.1 --port 5175 --strictPort',
    url: 'http://127.0.0.1:5175',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: { VITE_ENABLE_MOCKS: 'true' }
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } } }]
});