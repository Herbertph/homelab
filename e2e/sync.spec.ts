import { expect, test } from '@playwright/test'
import { createTask, pickProfile, resetTasks } from './helpers'

test('AC-13: a second device sees new tasks after focus and through polling', async ({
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

  await pageA.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(pageA.getByRole('button', { name: 'Comprar detergente' })).toBeVisible({
    timeout: 5000,
  })

  await contextA.close()
  await contextB.close()
})
