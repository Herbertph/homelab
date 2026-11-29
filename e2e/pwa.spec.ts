import { expect, test } from '@playwright/test'

test('TC-31 (AC-16): serves an installable standalone manifest with a dark theme', async ({
  request,
}) => {
  const response = await request.get('/manifest.json')
  expect(response.ok()).toBe(true)

  const manifest = (await response.json()) as {
    display: string
    theme_color: string
    background_color: string
    start_url: string
    icons: Array<{ src: string; sizes: string }>
  }

  expect(manifest.display).toBe('standalone')
  expect(manifest.theme_color).toBe('#09090b')
  expect(manifest.background_color).toBe('#09090b')
  expect(manifest.start_url).toBe('/inicio')
  expect(manifest.icons.some((icon) => icon.sizes === '512x512')).toBe(true)

  for (const icon of manifest.icons) {
    const iconResponse = await request.get(icon.src)
    expect(iconResponse.ok(), `${icon.src} should be served`).toBe(true)
  }
})
