import { expect, test } from '@playwright/test'

test('TC-47 (review R-2): the viewport allows pinch-zoom and keeps the mobile layout', async ({
  page,
}) => {
  await page.goto('/inicio')

  const viewport = page.locator('meta[name="viewport"]')
  await expect(viewport).toHaveCount(1)
  const content = (await viewport.getAttribute('content')) ?? ''

  expect(content).toContain('width=device-width')
  expect(content).toContain('initial-scale=1')
  expect(content).not.toContain('maximum-scale')
  expect(content).not.toContain('user-scalable=no')

  // With no maximum-scale, a pinch must increase the visual viewport scale.
  const scale = () => page.evaluate(() => window.visualViewport?.scale ?? 1)
  expect(await scale()).toBe(1)

  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.synthesizePinchGesture', {
    x: 206,
    y: 400,
    scaleFactor: 2.4,
    gestureSourceType: 'default',
  })
  await expect.poll(scale, { timeout: 3000 }).toBeGreaterThan(1.5)

  // The layout viewport is unchanged and the shell stays reachable after zooming.
  await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'HomeOps' })).toBeVisible()
})
