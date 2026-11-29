import { expect, test } from '@playwright/test'

test('(#14) the viewport meta allows pinch-zoom and keeps the mobile layout', async ({ page }) => {
  await page.goto('/inicio')

  const viewport = page.locator('meta[name="viewport"]')
  await expect(viewport).toHaveCount(1)
  const content = (await viewport.getAttribute('content')) ?? ''

  expect(content).toContain('width=device-width')
  expect(content).toContain('initial-scale=1')
  expect(content).not.toContain('maximum-scale')
  expect(content).not.toContain('user-scalable=no')
})
