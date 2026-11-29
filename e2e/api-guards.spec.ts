import { expect, test } from '@playwright/test'
import { createTaskViaApi, resetTasks } from './helpers'

interface ApiTask {
  id: string
  status: string
  assignedTo: string
  nextDueDate: string | null
}

const DAY_MS = 24 * 60 * 60 * 1000

async function listTasks(request: import('@playwright/test').APIRequestContext) {
  const response = await request.get('/api/tasks')
  const { tasks } = (await response.json()) as { tasks: ApiTask[] }
  return tasks
}

test('TC-43 (AC-7): claiming a completed task is rejected and keeps it completed', async ({
  request,
}) => {
  await resetTasks(request)
  const { task } = await createTaskViaApi(request, { title: 'Trocar filtro' })

  await request.post(`/api/tasks/${task.id}/complete`, { data: { profile: 'HERBERT' } })
  const claim = await request.post(`/api/tasks/${task.id}/claim`, { data: { profile: 'JESSIKA' } })

  expect(claim.status()).toBe(409)
  const stored = (await listTasks(request)).find((item) => item.id === task.id)
  expect(stored?.status).toBe('CONCLUIDA')
})

test('TC-44 (AC-7): a claim racing a completion never resurrects the completed task', async ({
  request,
}) => {
  // The race window is narrow, so probe it a few times; one resurrection is enough to fail.
  for (let attempt = 1; attempt <= 10; attempt += 1) {
    await resetTasks(request)
    const { task } = await createTaskViaApi(request, {
      title: 'Trocar filtro',
      isRecurring: true,
      recurrenceRule: 'DIARIA',
      nextDueDate: new Date(Date.now() + DAY_MS).toISOString(),
    })

    await Promise.all([
      request.post(`/api/tasks/${task.id}/complete`, { data: { profile: 'HERBERT' } }),
      request.post(`/api/tasks/${task.id}/claim`, { data: { profile: 'JESSIKA' } }),
    ])

    const tasks = await listTasks(request)
    const completed = tasks.filter((item) => item.status === 'CONCLUIDA')
    const open = tasks.filter((item) => item.status !== 'CONCLUIDA')

    expect(completed, `attempt ${attempt}: completed instances`).toHaveLength(1)
    expect(open, `attempt ${attempt}: open occurrences (only the regenerated one)`).toHaveLength(1)
  }
})

test('TC-45 (AC-7): claiming a nonexistent task returns 404 and creates nothing', async ({
  request,
}) => {
  await resetTasks(request)

  const claim = await request.post('/api/tasks/does-not-exist/claim', {
    data: { profile: 'HERBERT' },
  })

  expect(claim.status()).toBe(404)
  expect(await listTasks(request)).toHaveLength(0)
})
