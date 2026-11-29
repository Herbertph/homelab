import { expect, test } from '@playwright/test'
import { createTask, expectNoPicker, pickProfile, resetTasks } from './helpers'

test.describe('profile selection', () => {
  test.beforeEach(async ({ page, request }) => {
    await resetTasks(request)
    await page.goto('/inicio')
  })

  test('TC-1 (AC-1): asks who is using the device and remembers the answer', async ({ page }) => {
    const gate = page.getByRole('dialog', { name: 'Quem está usando este dispositivo?' })
    await expect(gate).toBeVisible()
    await expect(gate.getByRole('button', { name: 'Herbert' })).toBeVisible()
    await expect(gate.getByRole('button', { name: /Jéssika/ })).toBeVisible()

    await pickProfile(page, 'Jéssika')

    await expectNoPicker(page)
    await expect(
      page.getByRole('group', { name: 'Trocar perfil' }).getByRole('button', { name: /Jéssika/ }),
    ).toHaveAttribute('aria-pressed', 'true')

    await page.reload()
    await expectNoPicker(page)
    await expect(
      page.getByRole('group', { name: 'Trocar perfil' }).getByRole('button', { name: /Jéssika/ }),
    ).toHaveAttribute('aria-pressed', 'true')
  })

  test('TC-2 (AC-1): the picker offers exactly Herbert and Jéssika', async ({ page }) => {
    const gate = page.getByRole('dialog', { name: 'Quem está usando este dispositivo?' })
    await expect(gate).toBeVisible()

    await expect(gate.getByRole('button')).toHaveCount(2)
    await expect(gate.getByRole('button', { name: 'Herbert' })).toHaveCount(1)
    await expect(gate.getByRole('button', { name: 'Jéssika' })).toHaveCount(1)
  })

  test('TC-3 (AC-2): the header switcher changes the active profile instantly', async ({
    page,
  }) => {
    await pickProfile(page, 'Herbert')

    await page
      .getByRole('group', { name: 'Trocar perfil' })
      .getByRole('button', { name: /Jéssika/ })
      .click()

    await expect(
      page.getByRole('group', { name: 'Trocar perfil' }).getByRole('button', { name: /Jéssika/ }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(await page.evaluate(() => window.localStorage.getItem('homeops.profile'))).toBe('JESSIKA')
  })

  test('TC-4 (AC-2): shows the picker again when the stored profile is invalid', async ({
    page,
  }) => {
    await page.evaluate(() => window.localStorage.setItem('homeops.profile', 'MALFORMED'))
    await page.reload()

    await expect(
      page.getByRole('dialog', { name: 'Quem está usando este dispositivo?' }),
    ).toBeVisible()
  })

  test('TC-5 (AC-2): a claim after switching profiles belongs to the new profile', async ({
    page,
    request,
  }) => {
    await pickProfile(page, 'Herbert')
    await createTask(page, { title: 'Limpar caixa de areia' })

    await page
      .getByRole('group', { name: 'Trocar perfil' })
      .getByRole('button', { name: /Jéssika/ })
      .click()
    await page.getByRole('button', { name: 'Peguei' }).click()

    const card = page.locator('article').filter({ hasText: 'Limpar caixa de areia' })
    await expect(card).toContainText('EM ANDAMENTO')
    await expect(card).toContainText('Jéssika')

    const response = await request.get('/api/tasks')
    const { tasks } = (await response.json()) as {
      tasks: Array<{ title: string; assignedTo: string; status: string }>
    }
    expect(tasks[0].assignedTo).toBe('JESSIKA')
    expect(tasks[0].status).toBe('EM_ANDAMENTO')
  })
})
