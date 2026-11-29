import { expect, type APIRequestContext, type Page } from '@playwright/test'

/** Removes every task so each test starts from an empty house. */
export async function resetTasks(request: APIRequestContext) {
  const response = await request.get('/api/tasks')
  const { tasks } = (await response.json()) as { tasks: Array<{ id: string }> }
  for (const task of tasks) {
    await request.delete(`/api/tasks/${task.id}`)
  }
}

/** Picks a profile in the first-use gate. */
export async function pickProfile(page: Page, name: 'Herbert' | 'Jéssika') {
  const gate = page.getByRole('dialog', { name: 'Quem está usando este dispositivo?' })
  await gate.getByRole('button', { name }).click()
}

export async function expectNoPicker(page: Page) {
  await expect(
    page.getByRole('dialog', { name: 'Quem está usando este dispositivo?' }),
  ).toHaveCount(0)
}

export async function createTask(
  page: Page,
  fields: { title: string; description?: string },
) {
  await page.getByRole('button', { name: 'Nova tarefa' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nova tarefa' })
  await sheet.getByLabel('Título').fill(fields.title)
  if (fields.description) await sheet.getByLabel('Descrição').fill(fields.description)
  await sheet.getByRole('button', { name: 'Salvar' }).click()
  await expect(sheet).toHaveCount(0)
}

/** Today as YYYY-MM-DD in the household time zone. */
export function todayInSaoPaulo(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
}
