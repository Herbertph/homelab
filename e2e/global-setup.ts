// Warms both dev servers with a real browser before the suite starts: `next dev`
// compiles client chunks on first load, and the first chat test should not pay for it.
import { chromium } from '@playwright/test'

const APP_URL = `http://127.0.0.1:${process.env.E2E_PORT ?? '3123'}`
const NO_KEY_URL = `http://127.0.0.1:${process.env.E2E_NO_KEY_PORT ?? '3124'}`

export default async function globalSetup() {
  const browser = await chromium.launch()

  for (const base of [APP_URL, NO_KEY_URL]) {
    const page = await browser.newPage()
    try {
      await page.goto(`${base}/casal`, { waitUntil: 'networkidle', timeout: 180_000 })
      await page
        .getByRole('dialog', { name: 'Quem está usando este dispositivo?' })
        .waitFor({ timeout: 30_000 })
    } catch {
      // Best effort: a missed warm-up only costs the first test its compile time.
    } finally {
      await page.close()
    }
  }

  await browser.close()
}
