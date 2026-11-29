import { expect, test } from '@playwright/test'
import { createTask, pickProfile, resetTasks, todayInSaoPaulo } from './helpers'

test.beforeEach(async ({ page, request }) => {
  await resetTasks(request)
  await page.goto('/inicio')
  await pickProfile(page, 'Herbert')
})

async function openSheet(page: import('@playwright/test').Page, title: string) {
  await page.getByRole('button', { name: title, exact: true }).click()
  return page.getByRole('dialog', { name: 'Editar tarefa' })
}

test('AC-3: creates a task from the bottom sheet', async ({ page }) => {
  await page.getByRole('button', { name: 'Nova tarefa' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nova tarefa' })

  await sheet.getByLabel('Título').fill('Trocar lâmpada da sala')
  await sheet.getByRole('button', { name: 'MANUTENÇÃO' }).click()
  await sheet.getByRole('button', { name: 'NORMAL' }).click()
  await sheet.getByRole('button', { name: 'Herbert' }).click()
  await sheet.getByRole('button', { name: 'Salvar' }).click()

  await expect(sheet).toHaveCount(0)
  const card = page.locator('article').filter({ hasText: 'Trocar lâmpada da sala' })
  await expect(card).toContainText('PENDENTE')
  await expect(card).toContainText('MANUTENÇÃO')
  await expect(card).toContainText('Herbert')
})

test('AC-4: blocks blank titles and overlong text with inline errors', async ({ page, request }) => {
  await page.getByRole('button', { name: 'Nova tarefa' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nova tarefa' })

  await sheet.getByLabel('Título').fill('   ')
  await sheet.getByRole('button', { name: 'Salvar' }).click()
  await expect(sheet.getByRole('alert')).toContainText('Informe um título.')

  await sheet.getByLabel('Título').fill('a'.repeat(121))
  await sheet.getByRole('button', { name: 'Salvar' }).click()
  await expect(sheet.getByRole('alert')).toContainText('120')

  await sheet.getByLabel('Título').fill('Tarefa válida')
  await sheet.getByLabel('Descrição').fill('b'.repeat(501))
  await sheet.getByRole('button', { name: 'Salvar' }).click()
  await expect(sheet.getByRole('alert')).toContainText('500')

  await sheet.getByRole('button', { name: 'Fechar' }).click()
  const response = await request.get('/api/tasks')
  expect(((await response.json()) as { tasks: unknown[] }).tasks).toHaveLength(0)
})

test('AC-5: edits a task and deletes it after confirmation', async ({ page }) => {
  await createTask(page, { title: 'Limpar a rede' })

  const sheet = await openSheet(page, 'Limpar a rede')
  await sheet
    .getByRole('group', { name: 'Prioridade' })
    .getByRole('button', { name: 'URGENTE' })
    .click()
  await sheet.getByRole('button', { name: 'Salvar' }).click()

  await expect(page.getByRole('status')).toContainText('URGENTE: Limpar a rede')

  await openSheet(page, 'Limpar a rede')
  await page.getByRole('button', { name: 'Excluir tarefa' }).click()
  await page.getByRole('button', { name: 'Excluir', exact: true }).click()

  await expect(page.getByRole('button', { name: 'Limpar a rede' })).toHaveCount(0)
})

test('AC-6: the urgent banner dismisses for the current page session', async ({ page }) => {
  await createTask(page, { title: 'Lâmpada da sala queimada' })
  const sheet = await openSheet(page, 'Lâmpada da sala queimada')
  await sheet
    .getByRole('group', { name: 'Prioridade' })
    .getByRole('button', { name: 'URGENTE' })
    .click()
  await sheet.getByRole('button', { name: 'Salvar' }).click()

  await expect(page.getByRole('status')).toContainText('URGENTE: Lâmpada da sala queimada')
  await page.getByRole('button', { name: 'Dispensar alerta' }).click()
  await expect(page.getByRole('status')).toHaveCount(0)

  await page.reload()
  await expect(page.getByRole('status')).toContainText('URGENTE: Lâmpada da sala queimada')
})

test('AC-7 / AC-8: claim, then complete a one-off task into the history', async ({ page }) => {
  await createTask(page, { title: 'Limpar caixa de areia' })

  await page.getByRole('button', { name: 'Peguei' }).click()
  await expect(page.locator('article').filter({ hasText: 'Limpar caixa de areia' })).toContainText(
    'EM ANDAMENTO',
  )

  await page.getByRole('button', { name: 'Concluir' }).click()
  await expect(page.getByRole('button', { name: 'Limpar caixa de areia' })).toHaveCount(0)

  await page.getByRole('link', { name: 'Histórico' }).click()
  const history = page.locator('article').filter({ hasText: 'Limpar caixa de areia' })
  await expect(history).toContainText('Concluída por Herbert')
})

test('AC-9: completing a recurring task keeps the history and creates the next occurrence', async ({
  page,
  request,
}) => {
  await page.getByRole('button', { name: 'Nova tarefa' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nova tarefa' })
  await sheet.getByLabel('Título').fill('Limpar a rede')
  await sheet.getByRole('switch', { name: 'Recorrência' }).click()
  await sheet.getByRole('button', { name: 'SEMANAL' }).click()
  await sheet.getByLabel('Próxima execução').fill('2026-12-07T09:00')
  await sheet.getByRole('button', { name: 'Salvar' }).click()
  await expect(sheet).toHaveCount(0)

  await page.getByRole('link', { name: 'Rotinas' }).click()
  await page
    .getByRole('tab', { name: 'Rotinas' })
    .click()
  await page.getByRole('button', { name: 'Concluir' }).click()
  await expect(page.getByText('Concluída! Próxima:')).toBeVisible()

  await expect
    .poll(async () => {
      const response = await request.get('/api/tasks')
      const { tasks } = (await response.json()) as { tasks: Array<{ status: string }> }
      return tasks.filter((task) => task.status === 'CONCLUIDA').length
    })
    .toBe(1)

  const response = await request.get('/api/tasks')
  const { tasks } = (await response.json()) as {
    tasks: Array<{ title: string; status: string; nextDueDate: string | null }>
  }
  const open = tasks.filter((task) => task.status === 'PENDENTE')
  const done = tasks.filter((task) => task.status === 'CONCLUIDA')

  expect(done).toHaveLength(1)
  expect(open).toHaveLength(1)
  expect(open[0].nextDueDate).toBe(new Date('2026-12-14T12:00:00.000Z').toISOString())
})

test('AC-12: the history tab badge counts open tasks', async ({ page }) => {
  await createTask(page, { title: 'Tarefa um' })
  await createTask(page, { title: 'Tarefa dois' })
  await createTask(page, { title: 'Tarefa três' })

  await expect(page.getByTestId('open-tasks-badge')).toHaveText('3')

  await page.getByRole('button', { name: 'Concluir' }).first().click()
  await expect(page.getByTestId('open-tasks-badge')).toHaveText('2')
})

test('AC-14: deleting a recurring task leaves no new occurrence behind', async ({ page, request }) => {
  await page.getByRole('button', { name: 'Nova tarefa' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nova tarefa' })
  await sheet.getByLabel('Título').fill('Trocar filtro')
  await sheet.getByRole('switch', { name: 'Recorrência' }).click()
  await sheet.getByRole('button', { name: 'Salvar' }).click()
  await expect(sheet).toHaveCount(0)

  await page.getByRole('link', { name: 'Rotinas' }).click()
  await page.getByRole('button', { name: 'Trocar filtro' }).click()
  await page.getByRole('button', { name: 'Excluir tarefa' }).click()
  await page.getByRole('button', { name: 'Excluir', exact: true }).click()

  await expect(page.getByRole('button', { name: 'Trocar filtro' })).toHaveCount(0)

  const response = await request.get('/api/tasks')
  expect(((await response.json()) as { tasks: unknown[] }).tasks).toHaveLength(0)
})

test('AC-17: Contas shows a friendly placeholder', async ({ page }) => {
  await page.getByRole('link', { name: 'Contas' }).click()

  await expect(page.getByRole('heading', { name: 'Contas do mês' })).toBeVisible()
  await expect(page.getByText('chega na próxima atualização')).toBeVisible()
})

test('AC-11: Rotinas filters and empty states', async ({ page }) => {
  const today = todayInSaoPaulo()

  await page.getByRole('button', { name: 'Nova tarefa' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nova tarefa' })
  await sheet.getByLabel('Título').fill('Limpar caixa de areia')
  await sheet.getByRole('switch', { name: 'Recorrência' }).click()
  await sheet.getByLabel('Próxima execução').fill(`${today}T23:00`)
  await sheet.getByRole('button', { name: 'Salvar' }).click()
  await expect(sheet).toHaveCount(0)

  await page.getByRole('link', { name: 'Rotinas' }).click()

  await page.getByRole('tab', { name: 'Rotinas' }).click()
  const routine = page.locator('article').filter({ hasText: 'Limpar caixa de areia' })
  await expect(routine).toContainText('Próxima:')

  await page.getByRole('tab', { name: 'Urgentes' }).click()
  await expect(page.getByText('Nenhuma tarefa urgente. Tudo sob controle.')).toBeVisible()

  await page.getByRole('tab', { name: 'Histórico' }).click()
  await expect(page.getByText('Nada concluído ainda.')).toBeVisible()

  await page.getByRole('tab', { name: 'Hoje' }).click()
  await expect(page.getByRole('button', { name: 'Limpar caixa de areia' })).toBeVisible()
})
