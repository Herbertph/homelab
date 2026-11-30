import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { createTaskViaApi, pickProfile, resetTasks } from './helpers'

/** Seeds `count` open tasks assigned to `person`. */
async function seedAssigned(
  request: APIRequestContext,
  person: 'HERBERT' | 'JESSIKA',
  count: number,
  label: string,
) {
  for (let index = 1; index <= count; index += 1) {
    await createTaskViaApi(request, { title: `${label} ${index}`, assignedTo: person })
  }
}

/** Beam rotation in degrees, read from the animated transform. */
async function beamAngle(page: Page): Promise<number> {
  await page.waitForTimeout(900) // let the spring settle
  return page.getByTestId('balance-beam').evaluate((element) => {
    const { transform } = getComputedStyle(element)
    const matrix = /matrix\(([^)]+)\)/.exec(transform)
    if (!matrix) return 0
    const [a, b] = matrix[1].split(',').map(Number)
    return (Math.atan2(b, a) * 180) / Math.PI
  })
}

async function openBalance(page: Page) {
  await page.goto('/balanca')
  await pickProfile(page, 'Herbert')
}

test.beforeEach(async ({ request }) => {
  await resetTasks(request)
})

test('TC-69 (AC-1): Balança is the 5th tab, between Contas and Histórico', async ({ page }) => {
  // Warm the dev-server route so the client navigation below is not racing an on-demand compile.
  await page.request.get('/balanca')
  await page.goto('/inicio')
  await pickProfile(page, 'Herbert')

  const nav = page.getByRole('navigation', { name: 'Navegação principal' })
  const hrefs = await nav
    .getByRole('link')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href')))
  expect(hrefs).toEqual(['/inicio', '/rotinas', '/contas', '/balanca', '/historico', '/casal'])

  await page.getByRole('link', { name: 'Balança' }).click()
  await expect(page).toHaveURL(/\/balanca$/)
  await expect(
    page.getByRole('heading', { level: 1, name: 'Alguém está sobrecarregado?' }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: 'Balança' })).toHaveAttribute('aria-current', 'page')
})

test('TC-70 (AC-2): 12 x 8 shows 60,0% x 40,0% and tips towards Herbert', async ({
  page,
  request,
}) => {
  await seedAssigned(request, 'HERBERT', 12, 'Herbert')
  await seedAssigned(request, 'JESSIKA', 8, 'Jéssika')
  await openBalance(page)

  await expect(page.getByTestId('balance-herbert-pct')).toHaveText('60,0%')
  await expect(page.getByTestId('balance-jessika-pct')).toHaveText('40,0%')
  await expect(page.getByText('12 tarefas')).toBeVisible()
  await expect(page.getByText('8 tarefas')).toBeVisible()
  await expect(page.getByRole('status')).toContainText('A balança está pendendo para Herbert')
  await expect(page.getByText('Considerando os últimos 30 dias')).toBeVisible()

  // Herbert is on the left: the beam (and its pans) tips counter-clockwise.
  const angle = await beamAngle(page)
  expect(angle).toBeLessThan(-2)
})

test('TC-71 (AC-3): an even 55/45 split is balanced and stays level', async ({ page, request }) => {
  await seedAssigned(request, 'HERBERT', 11, 'Herbert')
  await seedAssigned(request, 'JESSIKA', 9, 'Jéssika')
  await openBalance(page)

  await expect(page.getByTestId('balance-herbert-pct')).toHaveText('55,0%')
  await expect(page.getByTestId('balance-jessika-pct')).toHaveText('45,0%')
  await expect(page.getByRole('status')).toContainText('Equilibrado')
  expect(Math.abs(await beamAngle(page))).toBeLessThan(1)
})

test('TC-72 (AC-4): above 25 pp the verdict asks for help with a stronger tilt', async ({
  page,
  request,
}) => {
  await seedAssigned(request, 'HERBERT', 12, 'Herbert')
  await seedAssigned(request, 'JESSIKA', 8, 'Jéssika')
  await openBalance(page)
  const subtleTilt = Math.abs(await beamAngle(page))

  await resetTasks(request)
  await seedAssigned(request, 'HERBERT', 15, 'Herbert')
  await seedAssigned(request, 'JESSIKA', 5, 'Jéssika')
  await page.reload()

  await expect(page.getByTestId('balance-herbert-pct')).toHaveText('75,0%')
  await expect(page.getByTestId('balance-jessika-pct')).toHaveText('25,0%')
  await expect(page.getByRole('status')).toContainText('Jéssika precisa de uma ajuda')

  const strongTilt = Math.abs(await beamAngle(page))
  expect(strongTilt).toBeGreaterThan(subtleTilt)
})

test('TC-73 (AC-6): without counted tasks it shows the friendly empty state', async ({ page }) => {
  await openBalance(page)

  await expect(
    page.getByText("Marquem 'Peguei' nas tarefas para eu medir a balança ⚖️"),
  ).toBeVisible()
  await expect(page.getByText('0,0%')).toHaveCount(0)
  expect(Math.abs(await beamAngle(page))).toBeLessThan(1)
})

test('TC-74 (AC-7): a single-sided month is 100,0% x 0,0%', async ({ page, request }) => {
  await seedAssigned(request, 'HERBERT', 5, 'Herbert')
  await openBalance(page)

  await expect(page.getByTestId('balance-herbert-pct')).toHaveText('100,0%')
  await expect(page.getByTestId('balance-jessika-pct')).toHaveText('0,0%')
  await expect(page.getByText('5 tarefas')).toBeVisible()
  await expect(page.getByText('0 tarefas')).toBeVisible()
  await expect(page.getByRole('status')).toContainText('Jéssika precisa de uma ajuda')
})

test('TC-75 (AC-8): a claim on the other phone reaches the balance screen', async ({
  browser,
  request,
}) => {
  await createTaskViaApi(request, { title: 'Limpar a rede' })

  const contextA = await browser.newContext()
  const contextB = await browser.newContext()
  const pageA = await contextA.newPage()
  const pageB = await contextB.newPage()

  await openBalance(pageA)
  await expect(pageA.getByText("Marquem 'Peguei' nas tarefas para eu medir a balança ⚖️")).toBeVisible()

  await pageB.goto('/inicio')
  await pickProfile(pageB, 'Jéssika')
  await pageB.getByRole('button', { name: 'Peguei' }).click()
  // The first POST to this route compiles it on demand in `next dev`; allow for that cold start.
  await expect(
    pageB.locator('article').filter({ hasText: 'Limpar a rede' }),
    'the claim should land on the claiming phone',
  ).toContainText('EM ANDAMENTO', { timeout: 15000 })

  await pageA.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(pageA.getByTestId('balance-jessika-pct')).toHaveText('100,0%', { timeout: 5000 })
  await expect(pageA.getByRole('status')).toContainText('Herbert precisa de uma ajuda')

  await contextA.close()
  await contextB.close()
})

test('TC-76 (AC-9): the 5-tab bar keeps its labels and fits 360/412 px', async ({ page }) => {
  await page.goto('/balanca')
  await pickProfile(page, 'Herbert')

  const nav = page.getByRole('navigation', { name: 'Navegação principal' })

  for (const [width, height] of [
    [360, 800],
    [412, 915],
  ] as const) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(200)

    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }))
    expect(metrics.scrollWidth, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(
      metrics.innerWidth + 1,
    )

    await expect(nav.getByRole('link')).toHaveCount(6)
    for (const label of ['Início', 'Rotinas', 'Contas', 'Balança', 'Histórico', 'Casal']) {
      const link = nav.getByRole('link', { name: label })
      await expect(link).toBeVisible()
      const box = await link.boundingBox()
      expect(box, `${label} link missing at ${width}px`).not.toBeNull()
      expect(box!.x).toBeGreaterThanOrEqual(0)
      expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1)
      expect(box!.width).toBeGreaterThan(30)
    }

    const navBox = await nav.boundingBox()
    expect(navBox!.x).toBeGreaterThanOrEqual(0)
    expect(navBox!.x + navBox!.width).toBeLessThanOrEqual(width + 1)
    expect(navBox!.y + navBox!.height).toBeLessThanOrEqual(height + 1)
  }
})

test('TC-77 (AC-8): an untouched balance screen updates through polling', async ({
  browser,
  request,
}) => {
  await createTaskViaApi(request, { title: 'Limpar a rede' })

  const contextA = await browser.newContext()
  const contextB = await browser.newContext()
  const pageA = await contextA.newPage()
  const pageB = await contextB.newPage()

  await openBalance(pageA)
  await expect(
    pageA.getByText("Marquem 'Peguei' nas tarefas para eu medir a balança ⚖️"),
  ).toBeVisible()

  await pageB.goto('/inicio')
  await pickProfile(pageB, 'Jéssika')
  await pageB.getByRole('button', { name: 'Peguei' }).click()
  await expect(
    pageB.locator('article').filter({ hasText: 'Limpar a rede' }),
  ).toContainText('EM ANDAMENTO', { timeout: 15000 })

  // Device A is not focused, clicked or reloaded: only the 5 s interval can bring the claim.
  await expect(pageA.getByTestId('balance-jessika-pct')).toHaveText('100,0%', { timeout: 12_000 })
  await expect(pageA.getByRole('status')).toContainText('Herbert precisa de uma ajuda')

  await contextA.close()
  await contextB.close()
})
