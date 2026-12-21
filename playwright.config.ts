import { defineConfig } from '@playwright/test';

const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined;

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { timeout: 5_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173',
    headless: true,
    locale: 'en-US',
    colorScheme: 'light',
    launchOptions: executablePath ? { executablePath } : undefined,
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: [
    {
      command: 'pnpm --filter duoscore-landing preview',
      url: 'http://localhost:4173',
      reuseExistingServer: true,
      timeout: 60_000,
    },
    {
      command: 'pnpm --filter duoscore-docs preview',
      url: 'http://localhost:4174/docs/',
      reuseExistingServer: true,
      timeout: 60_000,
    },
    {
      command: 'pnpm --filter duoscore-marketplace preview',
      url: 'http://localhost:4175/',
      reuseExistingServer: true,
      timeout: 60_000,
    },
  ],
});
