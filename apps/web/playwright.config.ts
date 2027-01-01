import { defineConfig } from '@playwright/test';

/** Browser-test configuration for reproducible Repovio web application checks. */
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  retries: 0,
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://[::1]:3000',
    headless: true,
    screenshot: 'only-on-failure',
    // Keep expected local times independent of the host's time zone.
    timezoneId: 'Europe/Berlin',
    trace: 'on-first-retry',
    viewport: { height: 900, width: 1440 },
  },
  projects: [{ name: 'chromium' }],
});
