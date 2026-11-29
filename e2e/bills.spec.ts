import { expect, test } from '@playwright/test'
import { addMonthsToRef, currentMonthRef, daysInMonth, formatMonthRef, previousMonthRef } from '../src/lib/duedate'
import {
  createBillViaApi,
  listBills,
  payBillViaApi,
  pickProfile,
  resetBills,
  todayInSaoPaulo,
} from './helpers'

const MONTH = currentMonthRef()
const PREVIOUS = previousMonthRef(MONTH)

test.beforeEach(async ({ page, request }) => {
  await resetBills(request)
  await page.goto('/contas')
  await pickProfile(page, 'Herbert')
})

test('TC-49 (AC-1): opens on the current month and navigates between months', async ({
  page,
  request,
}) => {
  await createBillViaApi(request, { title: 'Internet Fibra', monthRef: MONTH, amount: 119.9 })

  await page.reload()
  await expect(page.getByText(formatMonthRef(MONTH))).toBeVisible()
  await expect(page.locator('article').filter({ hasText: 'Internet Fibra' })).toBeVisible()

  await page.getByRole('button', { name: 'Mês anterior', exact: true }).click()
  await expect(page.getByText(formatMonthRef(PREVIOUS))).toBeVisible()
  await expect(page.getByText(/Nenhuma conta neste mês/)).toBeVisible()
  await expect(page.getByText('R$ 0,00').first()).toBeVisible()
  await expect(page.getByRole('progressbar')).toHaveCount(0)

  await page.getByRole('button', { name: 'Próximo mês', exact: true }).click()
  await expect(page.getByText(formatMonthRef(MONTH))).toBeVisible()
  await expect(page.locator('article').filter({ hasText: 'Internet Fibra' })).toBeVisible()
})

test('TC-50 (AC-2): summary cards and progress bar follow the month', async ({ page, request }) => {
  const paid = await createBillViaApi(request, { title: 'Aluguel', amount: 850, monthRef: MONTH })
  await createBillViaApi(request, { title: 'Internet Fibra', amount: 390, monthRef: MONTH })
  await payBillViaApi(request, paid.bill.id)

  await page.reload()
  const summary = page.getByRole('group', { name: 'Resumo do mês' })
  await expect(summary.getByText('R$ 1.240,00')).toBeVisible()
  await expect(summary.getByText('R$ 850,00')).toBeVisible()
  await expect(summary.getByText('R$ 390,00')).toBeVisible()
  await expect(page.getByText('68,5% pago')).toBeVisible()
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '68.5')
})

test('TC-51 (AC-3): one tap pays the bill and offers Undo', async ({ page, request }) => {
  await createBillViaApi(request, { title: 'Água Cagece', amount: 89.5, monthRef: MONTH })

  await page.reload()
  await page.getByRole('button', { name: 'Marcar como Pago' }).click()

  const row = page.locator('article').filter({ hasText: 'Água Cagece' })
  await expect(row).toContainText('PAGO por Herbert')
  await expect(page.getByText('Conta paga por Herbert.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Desfazer' })).toBeVisible()
  await expect(page.getByText('100% pago')).toBeVisible()

  const stored = (await listBills(request)).find((bill) => bill.title === 'Água Cagece')
  expect(stored?.status).toBe('PAGO')
  expect(stored?.paidBy).toBe('HERBERT')
  expect(stored?.paidAt).not.toBeNull()
})

test('TC-52 (AC-4): Undo reverts the payment and cards; without undo the state persists', async ({
  page,
  request,
}) => {
  await createBillViaApi(request, { title: 'Água Cagece', amount: 89.5, monthRef: MONTH })

  await page.reload()
  await page.getByRole('button', { name: 'Marcar como Pago' }).click()
  await page.getByRole('button', { name: 'Desfazer' }).click()

  await expect(page.getByText('Pagamento desfeito.')).toBeVisible()
  const row = page.locator('article').filter({ hasText: 'Água Cagece' })
  await expect(row).toContainText('PENDENTE')
  await expect(page.getByText('0% pago')).toBeVisible()

  const reverted = (await listBills(request)).find((bill) => bill.title === 'Água Cagece')
  expect(reverted?.status).toBe('PENDENTE')
  expect(reverted?.paidBy).toBe('NINGUEM')
  expect(reverted?.paidAt).toBeNull()

  await page.getByRole('button', { name: 'Marcar como Pago' }).click()
  await expect(page.getByText('100% pago')).toBeVisible()
  await page.reload()
  await expect(page.locator('article').filter({ hasText: 'Água Cagece' })).toContainText(
    'PAGO por Herbert',
  )
})

test('TC-53 (AC-5): paying twice keeps the original payment untouched', async ({ request }) => {
  const { bill } = await createBillViaApi(request, { title: 'Internet Fibra', monthRef: MONTH })

  const first = await payBillViaApi(request, bill.id, 'HERBERT')
  const second = await payBillViaApi(request, bill.id, 'JESSIKA')

  expect(first.changed).toBe(true)
  expect(second.changed).toBe(false)
  expect(second.bill.paidBy).toBe('HERBERT')
  expect(second.bill.paidAt).toBe(first.bill.paidAt)
})

test('TC-54 (AC-6): the sheet blocks invalid bills and stores 245,90 as 245.9', async ({
  page,
  request,
}) => {
  await page.getByRole('button', { name: 'Nova conta' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nova conta' })

  await sheet.getByRole('button', { name: 'Salvar' }).click()
  await expect(sheet.getByText('Informe um título.')).toBeVisible()

  await sheet.getByLabel('Título').fill('Energia Enel')
  await sheet.getByLabel('Valor').fill('0')
  await sheet.getByRole('button', { name: 'Salvar' }).click()
  await expect(sheet.getByText('O valor deve ser maior que zero.')).toBeVisible()

  await sheet.getByLabel('Valor').fill('abc')
  await sheet.getByRole('button', { name: 'Salvar' }).click()
  await expect(sheet.getByText('Informe um valor válido.')).toBeVisible()

  // The API enforces the same bounds even if the sheet is bypassed.
  const negative = await request.post('/api/bills', {
    data: {
      title: 'Conta negativa',
      amount: -5,
      category: 'OUTROS',
      monthRef: MONTH,
      dueDay: 10,
      isFixed: false,
      notes: null,
    },
  })
  expect(negative.status()).toBe(400)

  const tooBig = await request.post('/api/bills', {
    data: {
      title: 'Conta gigante',
      amount: 1000000,
      category: 'OUTROS',
      monthRef: MONTH,
      dueDay: 10,
      isFixed: false,
      notes: null,
    },
  })
  expect(tooBig.status()).toBe(400)

  await sheet.getByLabel('Valor').fill('245,90')
  await sheet.getByLabel('Dia de vencimento').fill('32')
  await sheet.getByRole('button', { name: 'Salvar' }).click()
  await expect(sheet.getByText(/entre 1 e 31/)).toBeVisible()

  await sheet.getByLabel('Dia de vencimento').fill('10')
  await sheet.getByLabel('Observações / Pix').fill('n'.repeat(501))
  await sheet.getByRole('button', { name: 'Salvar' }).click()
  await expect(sheet.getByText(/no máximo 500 caracteres/)).toBeVisible()

  await sheet.getByLabel('Observações / Pix').fill('Pix 123')
  await sheet.getByRole('button', { name: 'Salvar' }).click()
  await expect(sheet).toHaveCount(0)

  const row = page.locator('article').filter({ hasText: 'Energia Enel' })
  await expect(row).toContainText('R$ 245,90')

  const stored = (await listBills(request)).find((bill) => bill.title === 'Energia Enel')
  expect(stored?.amount).toBe(245.9)
})

test('TC-55 (AC-7): edits a bill and deletes it only after confirmation', async ({ page }) => {
  await page.getByRole('button', { name: 'Nova conta' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nova conta' })
  await sheet.getByLabel('Título').fill('Internet Fibra')
  await sheet.getByLabel('Valor').fill('119,90')
  await sheet.getByLabel('Dia de vencimento').fill('15')
  await sheet.getByRole('button', { name: 'Salvar' }).click()
  await expect(sheet).toHaveCount(0)

  await page.getByRole('button', { name: 'Internet Fibra' }).click()
  const edit = page.getByRole('dialog', { name: 'Editar conta' })
  await edit.getByLabel('Valor').fill('150,00')
  await edit.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.locator('article').filter({ hasText: 'Internet Fibra' })).toContainText(
    'R$ 150,00',
  )
  await expect(page.getByText('R$ 150,00').first()).toBeVisible()

  await page.getByRole('button', { name: 'Internet Fibra' }).click()
  await page.getByRole('button', { name: 'Excluir conta' }).click()
  await page.getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.getByRole('dialog', { name: 'Editar conta' })).toBeVisible()

  await page.getByRole('button', { name: 'Excluir conta' }).click()
  await page.getByRole('button', { name: 'Excluir', exact: true }).click()
  await expect(page.locator('article').filter({ hasText: 'Internet Fibra' })).toHaveCount(0)
  await expect(page.getByText('R$ 0,00').first()).toBeVisible()
})

test('TC-56 (AC-8): due-today and overdue alerts, never on paid bills', async ({ page, request }) => {
  const today = Number(todayInSaoPaulo().slice(8, 10))

  await createBillViaApi(request, { title: 'Água Cagece', monthRef: MONTH, dueDay: today })
  await createBillViaApi(request, { title: 'Aluguel', monthRef: PREVIOUS, dueDay: 31 })
  const paid = await createBillViaApi(request, { title: 'Energia Enel', monthRef: PREVIOUS, dueDay: 31 })
  await payBillViaApi(request, paid.bill.id)

  await page.reload()
  await expect(page.locator('article').filter({ hasText: 'Água Cagece' })).toContainText('vence hoje')

  await page.getByRole('button', { name: 'Mês anterior', exact: true }).click()
  await expect(page.locator('article').filter({ hasText: 'Aluguel' })).toContainText('atrasada')
  const paidRow = page.locator('article').filter({ hasText: 'Energia Enel' })
  await expect(paidRow).not.toContainText('atrasada')
  await expect(paidRow).toContainText('PAGO por Herbert')
})

test('TC-57 (AC-9): copies the previous month fixed bills as pending', async ({ page, request }) => {
  const paid = await createBillViaApi(request, {
    title: 'Energia Enel',
    amount: 245.9,
    category: 'UTILIDADES',
    monthRef: PREVIOUS,
    dueDay: 10,
    isFixed: true,
    notes: 'Pix 123',
  })
  await createBillViaApi(request, {
    title: 'Internet Fibra',
    amount: 119.9,
    category: 'ASSINATURAS',
    monthRef: PREVIOUS,
    dueDay: 15,
    isFixed: true,
  })
  await createBillViaApi(request, { title: 'Cinema', amount: 60, monthRef: PREVIOUS, dueDay: 20 })
  await payBillViaApi(request, paid.bill.id)

  await page.reload()
  await page.getByRole('button', { name: /Copiar contas fixas do mês anterior/ }).click()
  await expect(page.getByText('2 contas copiadas do mês anterior.')).toBeVisible()
  await expect(page.getByRole('button', { name: /Copiar contas fixas/ })).toHaveCount(0)

  const copied = (await listBills(request)).filter((bill) => bill.monthRef === MONTH)
  expect(copied).toHaveLength(2)
  const energia = copied.find((bill) => bill.title === 'Energia Enel')
  expect(energia).toMatchObject({
    amount: 245.9,
    category: 'UTILIDADES',
    dueDay: 10,
    isFixed: true,
    notes: 'Pix 123',
    status: 'PENDENTE',
    paidBy: 'NINGUEM',
    paidAt: null,
  })

  const original = (await listBills(request)).find((bill) => bill.title === 'Energia Enel')
  expect(original?.status).toBe('PENDENTE')
})

test('TC-58 (AC-10): the copy button is hidden when bills exist and reports an empty previous month', async ({
  page,
  request,
}) => {
  await createBillViaApi(request, { title: 'Cinema', monthRef: MONTH })

  await page.reload()
  await expect(page.getByRole('button', { name: /Copiar contas fixas/ })).toHaveCount(0)

  await resetBills(request)
  await page.getByRole('button', { name: 'Próximo mês', exact: true }).click()
  await page.getByRole('button', { name: /Copiar contas fixas do mês anterior/ }).click()

  await expect(page.getByText('Nada para copiar no mês anterior.')).toBeVisible()
  expect(await listBills(request)).toHaveLength(0)
})

test('TC-59 (AC-11): the Contas tab shows a green dot while a bill is due today or late', async ({
  page,
  request,
}) => {
  const today = Number(todayInSaoPaulo().slice(8, 10))
  const { bill } = await createBillViaApi(request, { title: 'Água Cagece', monthRef: MONTH, dueDay: today })

  await page.reload()
  await expect(page.getByTestId('bills-due-dot')).toBeVisible()

  await page.getByRole('button', { name: 'Mês anterior', exact: true }).click()
  await expect(page.getByTestId('bills-due-dot')).toBeVisible()

  await payBillViaApi(request, bill.id)

  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(page.getByTestId('bills-due-dot')).toHaveCount(0)
})

test('TC-60 (AC-12): a payment on one phone reaches the other after refocus', async ({
  browser,
  request,
}) => {
  const { bill } = await createBillViaApi(request, { title: 'Água Cagece', amount: 89.5, monthRef: MONTH })

  const contextA = await browser.newContext()
  const contextB = await browser.newContext()
  const pageA = await contextA.newPage()
  const pageB = await contextB.newPage()

  await pageA.goto('/contas')
  await pickProfile(pageA, 'Herbert')
  await pageB.goto('/contas')
  await pickProfile(pageB, 'Jéssika')

  await pageB.getByRole('button', { name: 'Marcar como Pago' }).click()
  await expect(pageB.getByText('100% pago')).toBeVisible()

  await pageA.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(pageA.getByText('PAGO por Jéssika')).toBeVisible({ timeout: 5000 })
  await expect(pageA.getByText('100% pago')).toBeVisible()

  await contextA.close()
  await contextB.close()
})

test('TC-61 (AC-1): month arrows work into the future', async ({ page }) => {
  const next = addMonthsToRef(MONTH, 1)

  await page.getByRole('button', { name: 'Próximo mês', exact: true }).click()
  await expect(page.getByText(formatMonthRef(next))).toBeVisible()
  await expect(page.getByText(/Nenhuma conta neste mês/)).toBeVisible()
})

test('TC-62 (AC-8): a due day past the month length clamps to the last day', async ({
  page,
  request,
}) => {
  const days = daysInMonth(MONTH)
  const today = Number(todayInSaoPaulo().slice(8, 10))

  await createBillViaApi(request, { title: 'Fechamento do cartão', monthRef: MONTH, dueDay: days })
  await createBillViaApi(request, { title: 'Condomínio', monthRef: MONTH, dueDay: 31 })

  await page.reload()
  const lastDayRow = page.locator('article').filter({ hasText: 'Fechamento do cartão' })
  const clampedRow = page.locator('article').filter({ hasText: 'Condomínio' })

  if (today < days) {
    await expect(lastDayRow).not.toContainText('vence hoje')
    await expect(lastDayRow).not.toContainText('atrasada')
    await expect(clampedRow).not.toContainText('vence hoje')
    await expect(clampedRow).not.toContainText('atrasada')
  } else {
    // Today is the last day of the month: the clamped due date is today.
    await expect(lastDayRow).toContainText('vence hoje')
    await expect(clampedRow).toContainText('vence hoje')
  }
})

test('TC-63 (AC-12): an untouched device sees a payment through polling', async ({
  browser,
  request,
}) => {
  await createBillViaApi(request, { title: 'Água Cagece', amount: 89.5, monthRef: MONTH })

  const contextA = await browser.newContext()
  const contextB = await browser.newContext()
  const pageA = await contextA.newPage()
  const pageB = await contextB.newPage()

  await pageA.goto('/contas')
  await pickProfile(pageA, 'Herbert')
  await pageB.goto('/contas')
  await pickProfile(pageB, 'Jéssika')

  await pageB.getByRole('button', { name: 'Marcar como Pago' }).click()
  await expect(pageB.getByText('100% pago')).toBeVisible()

  // Device A is not focused, clicked or reloaded: only the 5 s interval can bring the payment.
  await expect(pageA.getByText('PAGO por Jéssika')).toBeVisible({ timeout: 6000 })

  await contextA.close()
  await contextB.close()
})

test('TC-64 (FR-6): concurrent copy requests do not duplicate the month', async ({ request }) => {
  await createBillViaApi(request, { title: 'Energia Enel', monthRef: PREVIOUS, isFixed: true })
  await createBillViaApi(request, { title: 'Internet Fibra', monthRef: PREVIOUS, isFixed: true })

  const [first, second] = await Promise.all([
    request.post('/api/bills/copy-fixed', { data: { monthRef: MONTH } }),
    request.post('/api/bills/copy-fixed', { data: { monthRef: MONTH } }),
  ])

  const copies = (await listBills(request)).filter((bill) => bill.monthRef === MONTH)
  expect(copies, 'the month must receive exactly one copy of each fixed bill').toHaveLength(2)
  expect([first.status(), second.status()].sort()).toEqual([201, 409])
})

test('TC-65 (AC-1): the FAB creates the bill in the viewed month', async ({ page, request }) => {
  await page.getByRole('button', { name: 'Mês anterior', exact: true }).click()
  await expect(page.getByText(formatMonthRef(PREVIOUS))).toBeVisible()

  await page.getByRole('button', { name: 'Nova conta' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nova conta' })
  await sheet.getByLabel('Título').fill('Conta de outubro')
  await sheet.getByLabel('Valor').fill('90,00')
  await sheet.getByLabel('Dia de vencimento').fill('5')
  await sheet.getByRole('button', { name: 'Salvar' }).click()
  await expect(sheet).toHaveCount(0)

  await expect(page.locator('article').filter({ hasText: 'Conta de outubro' })).toBeVisible()
  const stored = (await listBills(request)).find((bill) => bill.title === 'Conta de outubro')
  expect(stored?.monthRef).toBe(PREVIOUS)

  await page.getByRole('button', { name: 'Próximo mês', exact: true }).click()
  await expect(page.getByText(formatMonthRef(MONTH))).toBeVisible()
  await expect(page.locator('article').filter({ hasText: 'Conta de outubro' })).toHaveCount(0)
})

test('TC-66 (FR-1/FR-2, mockup 03): the Contas layout holds at 360, 412, 800 and 1400 px', async ({
  page,
  request,
}, testInfo) => {
  const rent = await createBillViaApi(request, {
    title: 'Aluguel',
    amount: 850,
    monthRef: MONTH,
    dueDay: 10,
  })
  await createBillViaApi(request, {
    title: 'Internet Fibra',
    amount: 390,
    monthRef: MONTH,
    dueDay: 15,
  })
  await payBillViaApi(request, rent.bill.id)

  await page.reload()
  await expect(page.getByRole('group', { name: 'Resumo do mês' })).toBeVisible()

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
      innerWidth: window.innerWidth,
    }))
    expect(metrics.scrollWidth, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(
      metrics.innerWidth + 1,
    )

    const summaryBox = await page.getByRole('group', { name: 'Resumo do mês' }).boundingBox()
    expect(summaryBox!.x).toBeGreaterThanOrEqual(0)
    expect(summaryBox!.x + summaryBox!.width).toBeLessThanOrEqual(width + 1)
    await expect(page.getByText('R$ 1.240,00')).toBeVisible()
    await expect(page.getByText('68,5% pago')).toBeVisible()

    const navBox = await page
      .getByRole('navigation', { name: 'Navegação principal' })
      .boundingBox()
    expect(navBox!.y + navBox!.height).toBeLessThanOrEqual(height + 1)

    const fab = page.getByRole('button', { name: 'Nova conta' })
    await expect(fab).toBeVisible()
    const fabBox = await fab.boundingBox()
    expect(fabBox!.x + fabBox!.width).toBeLessThanOrEqual(width + 1)
    expect(fabBox!.y + fabBox!.height).toBeLessThanOrEqual(navBox!.y + 1)

    if (width >= 800) {
      const mainBox = await page.locator('main').boundingBox()
      expect(mainBox!.width, `desktop column too wide at ${width}px`).toBeLessThanOrEqual(449)
    }

    await page.screenshot({ path: testInfo.outputPath(`contas-${width}.png`), fullPage: true })

    await fab.click()
    const sheet = page.getByRole('dialog', { name: 'Nova conta' })
    await expect(sheet).toBeVisible()
    await page.waitForTimeout(700)
    const sheetBox = await sheet.boundingBox()
    expect(sheetBox!.y).toBeGreaterThanOrEqual(0)
    expect(sheetBox!.height).toBeLessThanOrEqual(height + 1)
    expect(sheetBox!.width).toBeLessThanOrEqual(width + 1)
    await page.screenshot({ path: testInfo.outputPath(`contas-sheet-${width}.png`) })

    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
  }
})
