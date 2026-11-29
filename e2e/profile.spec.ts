import { expect, test } from '@playwright/test'
import { expectNoPicker, pickProfile } from './helpers'

test.describe('profile selection', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/inicio')
  })

  test('AC-1: asks who is using the device and remembers the answer', async ({ page }) => {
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

  test('AC-2: the header switcher changes the active profile instantly', async ({ page }) => {
    await pickProfile(page, 'Herbert')

    await page.getByRole('group', { name: 'Trocar perfil' }).getByRole('button', { name: /Jéssika/ }).click()

    await expect(
      page.getByRole('group', { name: 'Trocar perfil' }).getByRole('button', { name: /Jéssika/ }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(await page.evaluate(() => window.localStorage.getItem('homeops.profile'))).toBe('JESSIKA')
  })

  test('AC-2: shows the picker again when the stored profile is invalid', async ({ page }) => {
    await page.evaluate(() => window.localStorage.setItem('homeops.profile', 'MALFORMED'))
    await page.reload()

    await expect(
      page.getByRole('dialog', { name: 'Quem está usando este dispositivo?' }),
    ).toBeVisible()
  })
})
