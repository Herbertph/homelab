import { expect, test } from '@playwright/test'
import { createTask, createTaskViaApi, pickProfile, resetTasks } from './helpers'

test('TC-34 (FR-3/FR-7, mockups 01/04): no horizontal overflow at 360, 412, 800 and 1400 px', async ({
  page,
  request,
}, testInfo) => {
  await resetTasks(request)
  await createTaskViaApi(request, {
    title: 'Lâmpada da sala queimada',
    category: 'MANUTENCAO',
    priority: 'URGENTE',
  })
  await createTaskViaApi(request, {
    title: 'Trocar lâmpada da sala',
    category: 'MANUTENCAO',
    assignedTo: 'HERBERT',
  })

  await page.goto('/inicio')
  await pickProfile(page, 'Herbert')
  await expect(page.locator('article')).toHaveCount(2)

  for (const [width, height] of [
    [360, 800],
    [412, 915],
    [800, 1024],
    [1400, 900],
  ] as const) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(200)

    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      innerWidth: window.innerWidth,
    }))
    expect(metrics.scrollWidth, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(
      metrics.innerWidth + 1,
    )

    await expect(page.getByRole('link', { name: 'HomeOps' })).toBeVisible()
    await expect(page.getByRole('status')).toContainText('URGENTE: Lâmpada da sala queimada')
    await expect(page.getByTestId('open-tasks-badge')).toHaveText('2')

    const nav = page.getByRole('navigation', { name: 'Navegação principal' })
    const navBox = await nav.boundingBox()
    expect(navBox, `bottom nav missing at ${width}px`).not.toBeNull()
    expect(navBox!.y + navBox!.height).toBeLessThanOrEqual(height + 1)
    expect(navBox!.x).toBeGreaterThanOrEqual(0)
    expect(navBox!.x + navBox!.width).toBeLessThanOrEqual(width + 1)

    const fabBox = await page.getByRole('button', { name: 'Nova tarefa' }).boundingBox()
    expect(fabBox, `FAB missing at ${width}px`).not.toBeNull()
    expect(fabBox!.x).toBeGreaterThanOrEqual(0)
    expect(fabBox!.x + fabBox!.width).toBeLessThanOrEqual(width + 1)
    expect(fabBox!.y + fabBox!.height, `FAB overlaps the bottom nav at ${width}px`).toBeLessThanOrEqual(
      navBox!.y + 1,
    )

    if (width >= 800) {
      const mainBox = await page.locator('main').boundingBox()
      expect(mainBox!.width, `desktop column too wide at ${width}px`).toBeLessThanOrEqual(449)
    }

    await page.screenshot({ path: testInfo.outputPath(`inicio-${width}.png`), fullPage: true })

    await page.getByRole('button', { name: 'Nova tarefa' }).click()
    const sheet = page.getByRole('dialog', { name: 'Nova tarefa' })
    await expect(sheet).toBeVisible()
    // Let the slide-up spring settle before measuring and capturing.
    await page.waitForTimeout(700)
    const sheetBox = await sheet.boundingBox()
    expect(sheetBox!.y).toBeGreaterThanOrEqual(0)
    expect(sheetBox!.height).toBeLessThanOrEqual(height + 1)
    expect(sheetBox!.width).toBeLessThanOrEqual(width + 1)
    await page.screenshot({ path: testInfo.outputPath(`sheet-${width}.png`), fullPage: false })

    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
  }
})

test('TC-35 (FR-2, mockup 04): the task sheet traps focus, closes with Escape and shows a focus ring', async ({
  page,
}) => {
  await page.goto('/inicio')
  await pickProfile(page, 'Herbert')

  const fab = page.getByRole('button', { name: 'Nova tarefa' })
  await fab.focus()
  await page.keyboard.press('Enter')

  const sheet = page.getByRole('dialog', { name: 'Nova tarefa' })
  await expect(sheet).toBeVisible()
  await expect(page.getByLabel('Título')).toBeFocused()

  // Shift+Tab from the first field reaches the close button, which must show the global focus ring.
  await page.keyboard.press('Shift+Tab')
  const ring = await page.evaluate(() => {
    const element = document.activeElement as HTMLElement
    const style = getComputedStyle(element)
    return {
      label: element.getAttribute('aria-label'),
      outlineStyle: style.outlineStyle,
      outlineWidth: style.outlineWidth,
    }
  })
  expect(ring.label).toBe('Fechar')
  expect(ring.outlineStyle).toBe('solid')
  expect(ring.outlineWidth).toBe('2px')

  // Tab through every control twice: focus must never leave the dialog.
  for (let index = 0; index < 40; index += 1) {
    await page.keyboard.press('Tab')
    const inside = await page.evaluate(() => {
      const dialog = document.querySelector('[role="dialog"]')
      return Boolean(dialog && document.activeElement && dialog.contains(document.activeElement))
    })
    expect(inside, `focus escaped the sheet after ${index + 1} Tab presses`).toBe(true)
  }

  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
})

test('TC-36 (AC-1): the profile gate keeps keyboard focus inside the dialog', async ({ page }) => {
  await page.goto('/inicio')
  const gate = page.getByRole('dialog', { name: 'Quem está usando este dispositivo?' })
  await expect(gate).toBeVisible()

  for (let index = 0; index < 6; index += 1) {
    await page.keyboard.press('Tab')
    const state = await page.evaluate(() => {
      const dialog = document.querySelector('[aria-labelledby="profile-question"]')
      const active = document.activeElement as HTMLElement | null
      return {
        inside: Boolean(dialog && active && dialog.contains(active)),
        focused: active?.getAttribute('aria-label') ?? active?.textContent?.trim().slice(0, 40) ?? '',
      }
    })
    expect(state.inside, `focus left the profile gate after ${index + 1} Tab presses (${state.focused})`).toBe(true)
  }
})

test('TC-40 (FR-1/FR-2): focus returns to the trigger when an overlay closes', async ({ page }) => {
  await page.goto('/inicio')
  await pickProfile(page, 'Herbert')

  // After the gate closes, the first Tab must land on a real control, not be swallowed by the body.
  await page.keyboard.press('Tab')
  const afterGate = await page.evaluate(() => document.activeElement?.tagName ?? 'NONE')
  expect(afterGate, 'the first Tab after choosing a profile does nothing').not.toBe('BODY')

  const fab = page.getByRole('button', { name: 'Nova tarefa' })
  await fab.focus()
  await page.keyboard.press('Enter')
  const sheet = page.getByRole('dialog', { name: 'Nova tarefa' })
  await expect(sheet).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
  await expect(fab, 'focus should return to the control that opened the sheet').toBeFocused()
})

test('TC-37 (AC-9): concurrent completion requests create a single next occurrence', async ({
  request,
}) => {
  // The race window is narrow, so probe it a few times; one duplicate is enough to fail.
  for (let attempt = 1; attempt <= 10; attempt += 1) {
    await resetTasks(request)
    const { task } = await createTaskViaApi(request, {
      title: 'Trocar filtro',
      isRecurring: true,
      recurrenceRule: 'DIARIA',
      nextDueDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    })

    await Promise.all([
      request.post(`/api/tasks/${task.id}/complete`, { data: { profile: 'HERBERT' } }),
      request.post(`/api/tasks/${task.id}/complete`, { data: { profile: 'JESSIKA' } }),
    ])

    const response = await request.get('/api/tasks')
    const { tasks } = (await response.json()) as {
      tasks: Array<{ title: string; status: string }>
    }

    expect(
      tasks.filter((item) => item.status === 'CONCLUIDA'),
      `attempt ${attempt}: completed instances`,
    ).toHaveLength(1)
    expect(
      tasks.filter((item) => item.status === 'PENDENTE'),
      `attempt ${attempt}: open occurrences`,
    ).toHaveLength(1)
  }
})

test('TC-38 (AC-3): long mixed-script titles render as plain text', async ({ page, request }) => {
  await resetTasks(request)
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/inicio')
  await pickProfile(page, 'Herbert')

  const base = 'Manutenção ⚠️ <img src=x onerror=alert(1)> açúcar '
  const title = base + 'é'.repeat(120 - base.length)

  let alerted = false
  page.on('dialog', async (dialog) => {
    alerted = true
    await dialog.dismiss()
  })

  await page.getByRole('button', { name: 'Nova tarefa' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nova tarefa' })
  await sheet.getByLabel('Título').fill(title)
  await sheet.getByRole('button', { name: 'Salvar' }).click()
  await expect(sheet).toHaveCount(0)

  const card = page.locator('article').filter({ hasText: '<img src=x onerror=alert(1)>' })
  await expect(card).toHaveCount(1)
  await expect(card.locator('img')).toHaveCount(0)
  expect(alerted).toBe(false)

  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth + 1)

  const response = await request.get('/api/tasks')
  const { tasks } = (await response.json()) as { tasks: Array<{ title: string }> }
  expect(tasks[0].title).toHaveLength(120)
})

test('TC-39 (FR-2): the task sheet can be closed and reopened without leftovers', async ({
  page,
  request,
}) => {
  await resetTasks(request)
  await page.goto('/inicio')
  await pickProfile(page, 'Herbert')

  await page.getByRole('button', { name: 'Nova tarefa' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nova tarefa' })
  await sheet.getByLabel('Título').fill('Rascunho descartado')
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)

  await page.getByRole('button', { name: 'Nova tarefa' }).click()
  const reopened = page.getByRole('dialog', { name: 'Nova tarefa' })
  await expect(reopened.getByLabel('Título')).toHaveValue('')
  await expect(reopened.getByLabel('Descrição')).toHaveValue('')

  await reopened.getByLabel('Título').fill('Tarefa nova')
  await reopened.getByRole('button', { name: 'Salvar' }).click()
  await expect(reopened).toHaveCount(0)
  await expect(page.locator('article').filter({ hasText: 'Tarefa nova' })).toHaveCount(1)

  await createTask(page, { title: 'Outra tarefa' })
  await expect(page.locator('article')).toHaveCount(2)
})

test('TC-41 (FR-12): secondary labels meet WCAG AA contrast', async ({ page, request }) => {
  await resetTasks(request)
  await createTaskViaApi(request, {
    title: 'Limpar a rede',
    category: 'MANUTENCAO',
    isRecurring: true,
    recurrenceRule: 'SEMANAL',
    nextDueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  })
  await page.goto('/inicio')
  await pickProfile(page, 'Herbert')
  await page.getByRole('link', { name: 'Rotinas' }).click()
  await expect(page.getByRole('tablist', { name: 'Filtros de rotinas' })).toBeVisible()

  const labels = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1
    canvas.height = 1
    const context = canvas.getContext('2d')
    if (!context) return []

    function rgb(color: string): [number, number, number] {
      context!.clearRect(0, 0, 1, 1)
      context!.fillStyle = color
      context!.fillRect(0, 0, 1, 1)
      const [r, g, b] = context!.getImageData(0, 0, 1, 1).data
      return [r, g, b]
    }
    function luminance([r, g, b]: [number, number, number]) {
      const channel = (value: number) => {
        const s = value / 255
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
      }
      return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
    }
    function ratio(foreground: [number, number, number], background: [number, number, number]) {
      const a = luminance(foreground)
      const b = luminance(background)
      const [light, dark] = a > b ? [a, b] : [b, a]
      return (light + 0.05) / (dark + 0.05)
    }

    const background = rgb(getComputedStyle(document.body).backgroundColor)
    return [...document.querySelectorAll('[class*="text-zinc-500"]')].map((element) => {
      const style = getComputedStyle(element)
      return {
        text: element.textContent.trim().slice(0, 60),
        fontSize: style.fontSize,
        ratio: Number(ratio(rgb(style.color), background).toFixed(2)),
      }
    })
  })

  expect(labels.length, 'expected at least one zinc-500 label').toBeGreaterThan(0)
  for (const label of labels) {
    expect(label.ratio, `"${label.text}" at ${label.fontSize}`).toBeGreaterThanOrEqual(4.5)
  }
})

test('TC-42 (FR-7): the task list uses valid list markup', async ({ page, request }) => {
  await resetTasks(request)
  await createTaskViaApi(request, { title: 'Tarefa da casa' })
  await page.goto('/inicio')
  await pickProfile(page, 'Herbert')
  await expect(page.locator('article')).toHaveCount(1)

  const children = await page.evaluate(() => {
    const list = [...document.querySelectorAll('ul')].find((element) =>
      element.querySelector('article'),
    )
    return list ? [...list.children].map((child) => child.tagName) : null
  })

  expect(children, 'task list not found').not.toBeNull()
  expect(children).toEqual(['LI'])
})

