import { defineConfig, devices } from '@playwright/test'

const ci = Boolean(process.env['CI'])

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: false,
  timeout: 60_000,
  retries: ci ? 1 : 0,
  use: {
    baseURL: process.env['E2E_BASE_URL'] ?? 'http://localhost:3000',
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'pnpm --filter api start:e2e',
      url: 'http://localhost:4000/api/v1/divisions',
      env: { MAIL_DRIVER: 'capture', SMS_DRIVER: 'capture' },
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: 'pipe',
    },
    {
      command: ci
        ? 'pnpm --filter web build && pnpm --filter web start --port 3000'
        : 'pnpm --filter web dev',
      url: 'http://localhost:3000/login',
      reuseExistingServer: !ci,
      timeout: 300_000,
      stdout: 'pipe',
    },
  ],
})
