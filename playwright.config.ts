import { defineConfig, devices } from '@playwright/test'

const PORT = process.env.E2E_PORT ?? '3123'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    ...devices['Pixel 7'],
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'npm run e2e:server',
    url: `http://127.0.0.1:${PORT}/inicio`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
})
