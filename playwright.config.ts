import { defineConfig, devices } from '@playwright/test'

const PORT = process.env.E2E_PORT ?? '3123'
const NO_KEY_PORT = process.env.E2E_NO_KEY_PORT ?? '3124'
const FAKE_ANTHROPIC_URL = process.env.FAKE_ANTHROPIC_URL ?? 'http://127.0.0.1:3900'

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  // Two `next dev` servers compile routes on demand and the machine is busy:
  // give each test (and every assertion) more headroom than the 30 s / 5 s defaults.
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [['github'], ['list']] : [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    ...devices['Pixel 7'],
    trace: 'on-first-retry',
  },
  webServer: [
    {
      name: 'fake-anthropic',
      command: 'npm run e2e:fake-anthropic',
      url: `${FAKE_ANTHROPIC_URL}/`,
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
    {
      name: 'app',
      command: 'npm run e2e:server',
      url: `http://127.0.0.1:${PORT}/inicio`,
      reuseExistingServer: !process.env.CI,
      timeout: 240_000,
    },
    {
      name: 'app-no-key',
      command: 'npm run e2e:server:no-key',
      url: `http://127.0.0.1:${NO_KEY_PORT}/inicio`,
      reuseExistingServer: !process.env.CI,
      timeout: 240_000,
    },
  ],
})
