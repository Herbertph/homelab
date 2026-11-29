import { expect, test } from '@playwright/test'
import { createTask, pickProfile, resetTasks } from './helpers'

test('TC-27 (AC-13): a second device sees new tasks after focus', async ({ browser, request }) => {
  await resetTasks(request)

  const contextA = await browser.newContext()
  const contextB = await browser.newContext()
  const pageA = await contextA.newPage()
  const pageB = await contextB.newPage()

  await pageA.goto('/inicio')
  await pickProfile(pageA, 'Herbert')
  await pageB.goto('/inicio')
  await pickProfile(pageB, 'Jéssika')

  await createTask(pageB, { title: 'Comprar detergente' })
  await expect(pageB.getByRole('button', { name: 'Comprar detergente' })).toBeVisible()

  await pageA.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(pageA.getByRole('button', { name: 'Comprar detergente' })).toBeVisible({
    timeout: 5000,
  })

  await contextA.close()
  await contextB.close()
})

test('TC-28 (AC-13): an untouched device sees a new task through polling', async ({
  browser,
  request,
}) => {
  await resetTasks(request)

  const contextA = await browser.newContext()
  const contextB = await browser.newContext()
  const pageA = await contextA.newPage()
  const pageB = await contextB.newPage()

  await pageA.goto('/inicio')
  await pickProfile(pageA, 'Herbert')
  await pageB.goto('/inicio')
  await pickProfile(pageB, 'Jéssika')

  await createTask(pageB, { title: 'Comprar detergente' })
  await expect(pageB.getByRole('button', { name: 'Comprar detergente' })).toBeVisible()

  // Device A is not focused, clicked or reloaded: only the 5 s interval can bring the task.
  await expect(pageA.getByRole('button', { name: 'Comprar detergente' })).toBeVisible({
    timeout: 6000,
  })

  await contextA.close()
  await contextB.close()
})

test('TC-17 (AC-7): a claim reaches the other device through polling', async ({
  browser,
  request,
}) => {
  await resetTasks(request)

  const contextA = await browser.newContext()
  const contextB = await browser.newContext()
  const pageA = await contextA.newPage()
  const pageB = await contextB.newPage()

  await pageA.goto('/inicio')
  await pickProfile(pageA, 'Herbert')
  await pageB.goto('/inicio')
  await pickProfile(pageB, 'Jéssika')

  await createTask(pageB, { title: 'Limpar a caixa de areia' })
  await expect(pageA.getByRole('button', { name: 'Limpar a caixa de areia' })).toBeVisible({
    timeout: 8000,
  })

  await pageA.getByRole('button', { name: 'Peguei' }).click()

  // Device B stays untouched after creating the task.
  const cardB = pageB.locator('article').filter({ hasText: 'Limpar a caixa de areia' })
  await expect(cardB).toContainText('EM ANDAMENTO', { timeout: 6000 })
  await expect(cardB).toContainText('Herbert')

  await contextA.close()
  await contextB.close()
})
