import { expect, test } from '@playwright/test'
import { toDateTimeLocalValue } from '../src/lib/dates'
import { createTask, dayInSaoPaulo, pickProfile, resetTasks, todayInSaoPaulo } from './helpers'

const DAY_MS = 24 * 60 * 60 * 1000

test.beforeEach(async ({ page, request }) => {
  await resetTasks(request)
  await page.goto('/inicio')
  await pickProfile(page, 'Herbert')
})

async function openSheet(page: import('@playwright/test').Page, title: string) {
  await page.getByRole('button', { name: title, exact: true }).click()
  return page.getByRole('dialog', { name: 'Editar tarefa' })
}

test('TC-6 (AC-3): creates a task from the bottom sheet', async ({ page }) => {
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

test('TC-7 (AC-4): blocks a blank title', async ({ page, request }) => {
  await page.getByRole('button', { name: 'Nova tarefa' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nova tarefa' })

  await sheet.getByLabel('Título').fill('   ')
  await sheet.getByRole('button', { name: 'Salvar' }).click()

  await expect(sheet.getByRole('alert')).toContainText('Informe um título.')
  await expect(sheet).toBeVisible()

  await sheet.getByRole('button', { name: 'Fechar' }).click()
  const response = await request.get('/api/tasks')
  expect(((await response.json()) as { tasks: unknown[] }).tasks).toHaveLength(0)
})

test('TC-8 (AC-4): blocks titles longer than 120 characters', async ({ page, request }) => {
  await page.getByRole('button', { name: 'Nova tarefa' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nova tarefa' })

  await sheet.getByLabel('Título').fill('a'.repeat(121))
  await sheet.getByRole('button', { name: 'Salvar' }).click()

  await expect(sheet.getByRole('alert')).toContainText('120')

  await sheet.getByRole('button', { name: 'Fechar' }).click()
  const response = await request.get('/api/tasks')
  expect(((await response.json()) as { tasks: unknown[] }).tasks).toHaveLength(0)
})

test('TC-9 (AC-4): blocks descriptions longer than 500 characters', async ({ page, request }) => {
  await page.getByRole('button', { name: 'Nova tarefa' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nova tarefa' })

  await sheet.getByLabel('Título').fill('Tarefa válida')
  await sheet.getByLabel('Descrição').fill('b'.repeat(501))
  await sheet.getByRole('button', { name: 'Salvar' }).click()

  await expect(sheet.getByRole('alert')).toContainText('500')

  await sheet.getByRole('button', { name: 'Fechar' }).click()
  const response = await request.get('/api/tasks')
  expect(((await response.json()) as { tasks: unknown[] }).tasks).toHaveLength(0)
})

test('TC-10 (AC-4): accepts the 120/500 character boundaries', async ({ page, request }) => {
  const title = 'a'.repeat(120)
  const description = 'b'.repeat(500)

  await page.getByRole('button', { name: 'Nova tarefa' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nova tarefa' })
  await sheet.getByLabel('Título').fill(title)
  await sheet.getByLabel('Descrição').fill(description)
  await sheet.getByRole('button', { name: 'Salvar' }).click()
  await expect(sheet).toHaveCount(0)

  const response = await request.get('/api/tasks')
  const { tasks } = (await response.json()) as {
    tasks: Array<{ title: string; description: string | null }>
  }
  expect(tasks).toHaveLength(1)
  expect(tasks[0].title).toHaveLength(120)
  expect(tasks[0].description).toHaveLength(500)
})

test('TC-11 (AC-5): edits a task and the card updates immediately', async ({ page }) => {
  await createTask(page, { title: 'Limpar a rede' })

  const sheet = await openSheet(page, 'Limpar a rede')
  await sheet
    .getByRole('group', { name: 'Prioridade' })
    .getByRole('button', { name: 'URGENTE' })
    .click()
  await sheet.getByRole('button', { name: 'Salvar' }).click()

  await expect(page.getByRole('status')).toContainText('URGENTE: Limpar a rede')
  await expect(page.locator('article').filter({ hasText: 'Limpar a rede' })).toContainText('Urgente')
})

test('TC-12 (AC-5): delete needs confirmation and cancelling keeps the task', async ({
  page,
  request,
}) => {
  await createTask(page, { title: 'Limpar a rede' })

  await openSheet(page, 'Limpar a rede')
  await page.getByRole('button', { name: 'Excluir tarefa' }).click()
  await expect(page.getByText('Excluir esta tarefa? Essa ação não pode ser desfeita.')).toBeVisible()
  await page.getByRole('button', { name: 'Cancelar' }).click()

  await expect(page.getByRole('button', { name: 'Excluir tarefa' })).toBeVisible()
  const stillThere = await request.get('/api/tasks')
  expect(((await stillThere.json()) as { tasks: unknown[] }).tasks).toHaveLength(1)

  await page.getByRole('button', { name: 'Excluir tarefa' }).click()
  await page.getByRole('button', { name: 'Excluir', exact: true }).click()

  await expect(page.getByRole('button', { name: 'Limpar a rede' })).toHaveCount(0)
  const afterDelete = await request.get('/api/tasks')
  expect(((await afterDelete.json()) as { tasks: unknown[] }).tasks).toHaveLength(0)
})

test('TC-13 (AC-6): the urgent banner dismisses for the current page session', async ({ page }) => {
  await createTask(page, { title: 'Lâmpada da sala queimada' })
  const sheet = await openSheet(page, 'Lâmpada da sala queimada')
  await sheet
    .getByRole('group', { name: 'Prioridade' })
    .getByRole('button', { name: 'URGENTE' })
    .click()
  await sheet.getByRole('button', { name: 'Salvar' }).click()

  await expect(page.getByRole('status')).toContainText('URGENTE: Lâmpada da sala queimada')
  await page.getByRole('button', { name: 'Dispensar alerta' }).click()
  await expect(page.getByRole('button', { name: 'Dispensar alerta' })).toHaveCount(0)

  await page.reload()
  await expect(page.getByRole('status')).toContainText('URGENTE: Lâmpada da sala queimada')
})

test('TC-14 (AC-6): no banner without open urgent tasks', async ({ page }) => {
  await createTask(page, { title: 'Comprar detergente' })

  await expect(page.getByRole('button', { name: 'Dispensar alerta' })).toHaveCount(0)
  await expect(page.getByText('URGENTE:')).toHaveCount(0)
})

test('TC-15 (AC-6): an urgent category alone triggers the banner', async ({ page }) => {
  await page.getByRole('button', { name: 'Nova tarefa' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nova tarefa' })
  await sheet.getByLabel('Título').fill('Vazamento no banheiro')
  await sheet
    .getByRole('group', { name: 'Categoria' })
    .getByRole('button', { name: 'URGENTE' })
    .click()
  await sheet.getByRole('button', { name: 'Salvar' }).click()

  await expect(page.getByRole('status')).toContainText('URGENTE: Vazamento no banheiro')
  await expect(page.locator('article').filter({ hasText: 'Vazamento no banheiro' })).toContainText(
    'PENDENTE',
  )
})

test('TC-16 (AC-7): Peguei moves the task to EM ANDAMENTO with the profile badge', async ({
  page,
}) => {
  await createTask(page, { title: 'Limpar caixa de areia' })

  await page.getByRole('button', { name: 'Peguei' }).click()

  const card = page.locator('article').filter({ hasText: 'Limpar caixa de areia' })
  await expect(card).toContainText('EM ANDAMENTO')
  await expect(card).toContainText('Herbert')
})

test('TC-18 (AC-8): completing a one-off task records who and when in Histórico', async ({
  page,
}) => {
  await createTask(page, { title: 'Limpar caixa de areia' })

  await page.getByRole('button', { name: 'Concluir' }).click()
  await expect(page.getByText('Tarefa concluída.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Limpar caixa de areia' })).toHaveCount(0)

  await page.getByRole('link', { name: 'Histórico' }).click()
  const history = page.locator('article').filter({ hasText: 'Limpar caixa de areia' })
  await expect(history).toContainText('Concluída por Herbert')
  await expect(history).toContainText(/Hoje, \d{2}:\d{2}/)
})

test('TC-19 (AC-9): completing a recurring task keeps the history and creates the next occurrence', async ({
  page,
  request,
}) => {
  // Due date computed from "now" so the test never rots as the clock moves (#8).
  const due = new Date(Date.now() + 3 * DAY_MS)
  due.setSeconds(0, 0)

  await page.getByRole('button', { name: 'Nova tarefa' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nova tarefa' })
  await sheet.getByLabel('Título').fill('Limpar a rede')
  await sheet.getByRole('switch', { name: 'Recorrência' }).click()
  await sheet.getByRole('button', { name: 'SEMANAL' }).click()
  await sheet.getByLabel('Próxima execução').fill(toDateTimeLocalValue(due))
  await sheet.getByRole('button', { name: 'Salvar' }).click()
  await expect(sheet).toHaveCount(0)

  await page.getByRole('link', { name: 'Rotinas' }).click()
  await page.getByRole('tab', { name: 'Rotinas' }).click()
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
    tasks: Array<{ title: string; status: string; nextDueDate: string | null; assignedTo: string }>
  }
  const open = tasks.filter((task) => task.status === 'PENDENTE')
  const done = tasks.filter((task) => task.status === 'CONCLUIDA')

  expect(done).toHaveLength(1)
  expect(open).toHaveLength(1)
  expect(open[0].nextDueDate).toBe(new Date(due.getTime() + 7 * DAY_MS).toISOString())
  expect(open[0].assignedTo).toBe('NINGUEM')
})

test('TC-20 (AC-10): an overdue daily task regenerates from the completion date', async ({
  page,
  request,
}) => {
  const yesterday = dayInSaoPaulo(-1)

  await page.getByRole('button', { name: 'Nova tarefa' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nova tarefa' })
  await sheet.getByLabel('Título').fill('Regar as plantas')
  await sheet.getByRole('switch', { name: 'Recorrência' }).click()
  await sheet.getByRole('button', { name: 'DIÁRIA' }).click()
  await sheet.getByLabel('Próxima execução').fill(`${yesterday}T09:00`)
  await sheet.getByRole('button', { name: 'Salvar' }).click()
  await expect(sheet).toHaveCount(0)

  await page.getByRole('link', { name: 'Rotinas' }).click()
  await page.getByRole('tab', { name: 'Rotinas' }).click()
  await page.locator('article').filter({ hasText: 'Regar as plantas' }).getByRole('button', { name: 'Concluir' }).click()
  await expect(page.getByText('Concluída! Próxima:')).toBeVisible()

  const response = await request.get('/api/tasks')
  const { tasks } = (await response.json()) as {
    tasks: Array<{ status: string; completedAt: string | null; nextDueDate: string | null }>
  }
  const done = tasks.filter((task) => task.status === 'CONCLUIDA')
  const open = tasks.filter((task) => task.status === 'PENDENTE')
  expect(done).toHaveLength(1)
  expect(open).toHaveLength(1)

  const completedAt = new Date(done[0].completedAt as string).getTime()
  const nextDue = new Date(open[0].nextDueDate as string).getTime()
  expect(nextDue - completedAt).toBe(24 * 60 * 60 * 1000)
})

test('TC-22 (AC-11): each Rotinas chip filters the list', async ({ page }) => {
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

test('TC-23 (AC-11): every filter has a friendly empty state', async ({ page }) => {
  await page.getByRole('link', { name: 'Rotinas' }).click()

  await page.getByRole('tab', { name: 'Hoje' }).click()
  await expect(page.getByText('Nada pendente para hoje. Aproveite!')).toBeVisible()

  await page.getByRole('tab', { name: 'Urgentes' }).click()
  await expect(page.getByText('Nenhuma tarefa urgente. Tudo sob controle.')).toBeVisible()

  await page.getByRole('tab', { name: 'Rotinas' }).click()
  await expect(page.getByText('Nenhuma rotina por aqui ainda. Toque em + para criar.')).toBeVisible()

  await page.getByRole('tab', { name: 'Histórico' }).click()
  await expect(page.getByText('Nada concluído ainda.')).toBeVisible()

  await page.getByRole('link', { name: 'Início' }).click()
  await expect(page.getByText('Nada pendente para hoje. Aproveite!')).toBeVisible()

  await page.getByRole('link', { name: 'Histórico' }).click()
  await expect(page.getByRole('heading', { name: 'Histórico' })).toBeVisible()
  await expect(page.getByText('Nada concluído ainda.')).toBeVisible()
})

test('TC-24 (AC-11): Histórico lists completed tasks newest first', async ({ page }) => {
  await createTask(page, { title: 'Primeira tarefa' })
  await createTask(page, { title: 'Segunda tarefa' })

  await page
    .locator('article')
    .filter({ hasText: 'Primeira tarefa' })
    .getByRole('button', { name: 'Concluir' })
    .click()
  await expect(page.getByText('Tarefa concluída.').last()).toBeVisible()
  await page.waitForTimeout(1100)
  await page
    .locator('article')
    .filter({ hasText: 'Segunda tarefa' })
    .getByRole('button', { name: 'Concluir' })
    .click()
  await expect(page.getByText('Tarefa concluída.').last()).toBeVisible()

  await page.getByRole('link', { name: 'Histórico' }).click()
  await expect(page.locator('article')).toHaveCount(2)

  const texts = await page.locator('article').allTextContents()
  const second = texts.findIndex((text) => text.includes('Segunda tarefa'))
  const first = texts.findIndex((text) => text.includes('Primeira tarefa'))
  expect(second).toBe(0)
  expect(first).toBe(1)
})

test('TC-25 (AC-12): the history tab badge counts open tasks', async ({ page }) => {
  await createTask(page, { title: 'Tarefa um' })
  await createTask(page, { title: 'Tarefa dois' })
  await createTask(page, { title: 'Tarefa três' })

  await expect(page.getByTestId('open-tasks-badge')).toHaveText('3')

  await page.getByRole('button', { name: 'Concluir' }).first().click()
  await expect(page.getByTestId('open-tasks-badge')).toHaveText('2')
})

test('TC-26 (AC-12): the badge disappears when no open task remains', async ({ page }) => {
  await createTask(page, { title: 'Tarefa única' })
  await expect(page.getByTestId('open-tasks-badge')).toHaveText('1')

  await openSheet(page, 'Tarefa única')
  await page.getByRole('button', { name: 'Excluir tarefa' }).click()
  await page.getByRole('button', { name: 'Excluir', exact: true }).click()

  await expect(page.getByTestId('open-tasks-badge')).toHaveCount(0)
})

test('TC-29 (AC-14): deleting a recurring task leaves no new occurrence behind', async ({
  page,
  request,
}) => {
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

test('TC-33 (AC-17 superseded by AC-1): Contas shows the bills module, not the placeholder', async ({
  page,
}) => {
  await page.getByRole('link', { name: 'Contas' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Contas do Mês' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mês anterior', exact: true })).toBeVisible()
  await expect(page.getByText('Total do Mês')).toBeVisible()
  await expect(page.getByText('chega na próxima atualização')).toHaveCount(0)
})
