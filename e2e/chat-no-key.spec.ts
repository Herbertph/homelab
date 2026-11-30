import { expect, test } from '@playwright/test'
import {
  NO_KEY_BASE_URL,
  fakeAnthropicRequests,
  pickProfile,
  resetChatDatabase,
  resetFakeAnthropic,
} from './helpers'

const NO_KEY_DB = 'file:../data/e2e-no-key.db'

// The no-key server is the last dev server to warm its chunks on a cold run.
test.describe.configure({ timeout: 90_000 })

test.beforeEach(async () => {
  resetChatDatabase(NO_KEY_DB)
  await resetFakeAnthropic()
})

test('TC-73 (AC-4): without a key the message is saved, the banner shows and nothing is sent to Anthropic', async ({
  page,
}) => {
  await page.goto(`${NO_KEY_BASE_URL}/casal`)
  await pickProfile(page, 'Herbert')

  // The first API hit compiles the route in `next dev`; allow for that cold start.
  await expect(page.getByTestId('chat-setup-banner')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId('chat-setup-banner')).toContainText('ANTHROPIC_API_KEY')

  const before = (await fakeAnthropicRequests()).length

  await page.getByLabel('Sua mensagem').fill('Hoje foi um dia difícil')
  await page.getByRole('button', { name: 'Enviar' }).click()

  // Cold `next dev` compile of the POST route on this fresh server.
  await expect(page.getByText('Hoje foi um dia difícil')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('Não foi possível gerar a resposta.')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId('chat-setup-banner')).toContainText(
    'O assistente ainda não está configurado',
  )
  await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeVisible()

  // No external call was attempted.
  expect((await fakeAnthropicRequests()).length).toBe(before)

  // Retrying reuses the saved message instead of duplicating it.
  await page.getByRole('button', { name: 'Tentar novamente' }).click()
  await expect(page.getByText('Não foi possível gerar a resposta.')).toBeVisible()
  await expect(page.getByText('Hoje foi um dia difícil')).toHaveCount(1)

  const list = await page.request.get(`${NO_KEY_BASE_URL}/api/chat/messages`)
  const { messages } = (await list.json()) as { messages: Array<{ author: string; content: string }> }
  expect(messages).toHaveLength(1)
  expect(messages[0]).toMatchObject({ author: 'HERBERT', content: 'Hoje foi um dia difícil' })
})

test('TC-74 (AC-10): the hourly budget answers a friendly 429 without calling Anthropic', async ({
  page,
}) => {
  // The no-key server runs with CHAT_RATE_LIMIT_PER_HOUR=2.
  const before = (await fakeAnthropicRequests()).length
  let rateLimited: { status: number; body: { errors?: { form?: string } } } | null = null

  for (let attempt = 1; attempt <= 6 && !rateLimited; attempt += 1) {
    const response = await page.request.post(`${NO_KEY_BASE_URL}/api/chat/messages`, {
      data: { profile: 'HERBERT', content: `mensagem ${attempt}` },
    })
    if (response.status() === 429) {
      rateLimited = { status: response.status(), body: await response.json() }
    }
  }

  expect(rateLimited, 'the limiter should answer 429 once the budget is spent').not.toBeNull()
  expect(rateLimited!.body.errors?.form).toBe(
    'Vamos respirar um pouco e conversamos mais em instantes 🙂',
  )
  expect((await fakeAnthropicRequests()).length).toBe(before)
})
