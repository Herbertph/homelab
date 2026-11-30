import { expect, test, type Page } from '@playwright/test'
import {
  fakeAnthropicRequests,
  listChatMessages,
  pickProfile,
  resetChatDatabase,
  resetFakeAnthropic,
  seedChatDatabase,
  sendChatMessage,
  setFakeAnthropicMode,
} from './helpers'

test.beforeEach(async ({ request }) => {
  resetChatDatabase()
  await resetFakeAnthropic()
  await request.get('/api/tasks')
})

// Two dev servers compile on demand; the API-failure retry waits on a cold route.
test.describe.configure({ timeout: 120_000 })

async function openChat(page: Page) {
  await page.goto('/casal')
  await pickProfile(page, 'Herbert')
}

async function sendFromUi(page: Page, content: string) {
  await page.getByLabel('Sua mensagem').fill(content)
  await page.getByRole('button', { name: 'Enviar' }).click()
}

test('TC-79 (AC-1, AC-13): the 6th tab opens the chat with both footer notes', async ({ page }) => {
  await page.request.get('/casal')
  await page.goto('/inicio')
  await pickProfile(page, 'Herbert')

  const nav = page.getByRole('navigation', { name: 'Navegação principal' })
  const hrefs = await nav
    .getByRole('link')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href')))
  expect(hrefs).toEqual(['/inicio', '/rotinas', '/contas', '/balanca', '/historico', '/casal'])

  await page.getByRole('link', { name: 'Casal' }).click()
  await expect(page).toHaveURL(/\/casal$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Casal' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Casal' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByLabel('Sua mensagem')).toBeVisible()

  await expect(
    page.getByText('O assistente oferece sugestões e não substitui terapia ou ajuda profissional.'),
  ).toBeVisible()
  await expect(
    page.getByText('As mensagens são enviadas à Anthropic para gerar as respostas.'),
  ).toBeVisible()
})

test('TC-80 (AC-1, AC-11): six tabs stay inside the viewport at 360/412 px', async ({ page }) => {
  await openChat(page)
  const nav = page.getByRole('navigation', { name: 'Navegação principal' })

  for (const [width, height] of [
    [360, 800],
    [412, 915],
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

    await expect(nav.getByRole('link')).toHaveCount(6)
    for (const label of ['Início', 'Rotinas', 'Contas', 'Balança', 'Histórico', 'Casal']) {
      const link = nav.getByRole('link', { name: label })
      await expect(link).toBeVisible()
      const box = await link.boundingBox()
      expect(box, `${label} link missing at ${width}px`).not.toBeNull()
      expect(box!.x).toBeGreaterThanOrEqual(0)
      expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1)
      expect(box!.width).toBeGreaterThan(24)
    }

    // The fixed input bar must stay clear of the bottom navigation.
    const navBox = await nav.boundingBox()
    const inputBox = await page.getByLabel('Sua mensagem').boundingBox()
    expect(navBox).not.toBeNull()
    expect(inputBox).not.toBeNull()
    expect(inputBox!.y + inputBox!.height).toBeLessThanOrEqual(navBox!.y + 1)
    expect(inputBox!.x).toBeGreaterThanOrEqual(0)
    expect(inputBox!.x + inputBox!.width).toBeLessThanOrEqual(width + 1)
  }
})

test('TC-81 (AC-2): sending a message shows the waiting indicator then the reply', async ({
  page,
  request,
}) => {
  await openChat(page)

  await sendFromUi(page, 'Hoje foi difícil conversarmos sobre dinheiro')

  await expect(page.getByRole('status')).toContainText('está pensando')
  await expect(page.getByText(/Resposta do assistente \(\d+ mensagens no contexto\)\./)).toBeVisible({
    timeout: 15_000,
  })
  await expect(page.getByText('Hoje foi difícil conversarmos sobre dinheiro')).toBeVisible()

  const main = page.getByRole('main')
  await expect(main.getByText('Herbert', { exact: true })).toBeVisible()
  await expect(main.getByText('Assistente', { exact: true })).toBeVisible()

  const messages = await listChatMessages(request)
  expect(messages.map((message) => message.author)).toEqual(['HERBERT', 'ASSISTANT'])
})

test('TC-82 (AC-3): blank and oversized messages are blocked and not persisted', async ({
  page,
  request,
}) => {
  await openChat(page)

  await page.getByRole('button', { name: 'Enviar' }).click()
  await expect(page.getByText('Escreva uma mensagem.')).toBeVisible()
  expect(await listChatMessages(request)).toHaveLength(0)

  await page.getByLabel('Sua mensagem').fill('   ')
  await page.getByRole('button', { name: 'Enviar' }).click()
  await expect(page.getByText('Escreva uma mensagem.')).toBeVisible()

  const oversized = 'a'.repeat(2001)
  await page.getByLabel('Sua mensagem').fill(oversized)
  await expect(page.getByText('2001/2000')).toBeVisible()
  await page.getByRole('button', { name: 'Enviar' }).click()
  await expect(page.getByText(/deve ter no máximo 2000 caracteres/)).toBeVisible()
  expect(await listChatMessages(request)).toHaveLength(0)
})

test('TC-83 (AC-5): an Anthropic failure keeps the message and the retry succeeds', async ({
  page,
  request,
}) => {
  await openChat(page)
  await setFakeAnthropicMode('auth')

  await sendFromUi(page, 'Precisamos falar sobre as contas')
  await expect(page.getByText('Não foi possível gerar a resposta.')).toBeVisible()
  await expect(page.getByText('A chave da Anthropic não foi aceita.')).toBeVisible()
  await expect(page.getByText('Precisamos falar sobre as contas')).toBeVisible()

  const afterFailure = await listChatMessages(request)
  expect(afterFailure.map((message) => message.author)).toEqual(['HERBERT'])

  await setFakeAnthropicMode('ok')
  await page.getByRole('button', { name: 'Tentar novamente' }).click()

  // First hit on the retry route compiles it in `next dev`; allow for that cold start.
  await expect(page.getByText(/Resposta do assistente/)).toBeVisible({ timeout: 30_000 })
  const afterRetry = await listChatMessages(request)
  expect(afterRetry.map((message) => message.author)).toEqual(['HERBERT', 'ASSISTANT'])
  expect(afterRetry.filter((message) => message.author === 'HERBERT')).toHaveLength(1)
})

test('TC-84 (AC-6): only the last 30 messages go to the assistant', async ({ page }) => {
  seedChatDatabase(40)

  const response = await page.request.post('/api/chat/messages', {
    data: { profile: 'HERBERT', content: 'mensagem final' },
  })
  expect(response.ok()).toBeTruthy()

  const requests = await fakeAnthropicRequests()
  expect(requests).toHaveLength(1)

  const sent = requests[0].messages
  expect(sent).toHaveLength(30)
  expect(sent[0].content).toBe('mensagem 12')
  expect(sent[sent.length - 1].content).toBe('mensagem final')
  expect(requests[0].system).toContain('português do Brasil')
  expect(requests[0].system).toContain('não substitui terapia')
  expect(sent.every((message) => message.role === 'user')).toBe(true)
})

test('TC-85 (AC-7): each author renders with its own badge and the assistant never repeats', async ({
  page,
  request,
}) => {
  await sendChatMessage(request, 'Como foi o dia?', 'HERBERT')
  await sendChatMessage(request, 'Foi corrido, mas tudo bem', 'JESSIKA')

  await page.goto('/casal')
  await pickProfile(page, 'Herbert')

  const main = page.getByRole('main')
  await expect(main.getByText('Herbert', { exact: true })).toBeVisible()
  await expect(main.getByText('Jéssika', { exact: true })).toBeVisible()
  await expect(main.getByText('Assistente', { exact: true })).toHaveCount(2)

  const messages = await listChatMessages(request)
  for (let index = 1; index < messages.length; index += 1) {
    const previous = messages[index - 1].author
    const current = messages[index].author
    expect(
      previous === 'ASSISTANT' && current === 'ASSISTANT',
      'the assistant must never reply twice in a row',
    ).toBe(false)
  }
})

test('TC-86 (AC-8): a message sent on one phone reaches the other', async ({ browser, request }) => {
  resetChatDatabase()

  const contextA = await browser.newContext()
  const contextB = await browser.newContext()
  const pageA = await contextA.newPage()
  const pageB = await contextB.newPage()

  await pageA.goto('/casal')
  await pickProfile(pageA, 'Herbert')
  await pageB.goto('/casal')
  await pickProfile(pageB, 'Jéssika')

  await sendFromUi(pageB, 'Queria agradecer o jantar de ontem')
  await expect(pageB.getByText(/Resposta do assistente/)).toBeVisible()

  await pageA.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(pageA.getByText('Queria agradecer o jantar de ontem')).toBeVisible({ timeout: 5000 })
  await expect(pageA.getByText(/Resposta do assistente/)).toBeVisible()

  await contextA.close()
  await contextB.close()
})

test('TC-87 (AC-9): deleting is limited to your own messages', async ({ page, request }) => {
  const mine = await sendChatMessage(request, 'Mensagem do Herbert', 'HERBERT')
  const theirs = await sendChatMessage(request, 'Mensagem da Jéssika', 'JESSIKA')

  await page.goto('/casal')
  await pickProfile(page, 'Herbert')

  // Jéssika's message and the assistant replies expose no delete button for Herbert.
  await expect(page.getByRole('button', { name: 'Excluir a mensagem de Jéssika' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Excluir a mensagem de Herbert' })).toHaveCount(1)

  // API guards: someone else's message and assistant messages are 403.
  const rivalDelete = await request.delete(`/api/chat/messages/${theirs.message.id}`, {
    data: { profile: 'HERBERT' },
  })
  expect(rivalDelete.status()).toBe(403)

  const assistantId = (await listChatMessages(request)).find(
    (message) => message.author === 'ASSISTANT',
  )!.id
  const assistantDelete = await request.delete(`/api/chat/messages/${assistantId}`, {
    data: { profile: 'HERBERT' },
  })
  expect(assistantDelete.status()).toBe(403)

  // Happy path: Herbert deletes his own message after confirmation.
  await page.getByRole('button', { name: 'Excluir a mensagem de Herbert' }).click()
  await expect(page.getByText('Excluir esta mensagem? A conversa continua sem ela.')).toBeVisible()
  await page.getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.getByText('Excluir esta mensagem? A conversa continua sem ela.')).toHaveCount(0)
  await expect(page.getByText('Mensagem do Herbert')).toBeVisible()

  await page.getByRole('button', { name: 'Excluir a mensagem de Herbert' }).click()
  await page.getByRole('button', { name: 'Excluir', exact: true }).click()

  await expect(page.getByText('Mensagem do Herbert')).toHaveCount(0)
  await expect(page.getByText('Mensagem excluída.')).toBeVisible()
  const remaining = await listChatMessages(request)
  expect(remaining.some((message) => message.id === mine.message.id)).toBe(false)
})

test('TC-90 (AC-7): concurrent retries create a single assistant reply', async ({ request }) => {
  await setFakeAnthropicMode('auth')
  const sent = await sendChatMessage(request, 'Mensagem para retry', 'HERBERT')
  expect(sent.reply).toBeNull()

  await setFakeAnthropicMode('ok')
  await Promise.all([
    request.post(`/api/chat/messages/${sent.message.id}/retry`, { data: { profile: 'HERBERT' } }),
    request.post(`/api/chat/messages/${sent.message.id}/retry`, { data: { profile: 'HERBERT' } }),
  ])

  const messages = await listChatMessages(request)
  expect(messages.filter((message) => message.author === 'ASSISTANT')).toHaveLength(1)
})

test('TC-91 (FR-3, #21): the retry affordance survives a page reload', async ({ page, request }) => {
  await openChat(page)
  await setFakeAnthropicMode('auth')

  await sendFromUi(page, 'Mensagem órfã depois do reload')
  await expect(page.getByText('Não foi possível gerar a resposta.')).toBeVisible()

  const [orphan] = await listChatMessages(request)
  const beforeReload = await page.request.get('/api/chat/messages')
  expect(((await beforeReload.json()) as { pendingReplyIds: string[] }).pendingReplyIds).toEqual([
    orphan.id,
  ])

  // The client state (replyErrors) is gone, but the pending state comes from the server.
  await page.reload()
  await expect(page.getByText('O assistente não respondeu a esta mensagem.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeVisible()

  await setFakeAnthropicMode('ok')
  await page.getByRole('button', { name: 'Tentar novamente' }).click()
  await expect(page.getByText(/Resposta do assistente/)).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('button', { name: 'Tentar novamente' })).toHaveCount(0)

  const afterRetry = await page.request.get('/api/chat/messages')
  expect(((await afterRetry.json()) as { pendingReplyIds: string[] }).pendingReplyIds).toEqual([])
})

test('TC-92 (FR-7, #21): retrying an already answered message answers 409', async ({ request }) => {
  await setFakeAnthropicMode('auth')
  const sent = await sendChatMessage(request, 'Mensagem para retry idempotente', 'HERBERT')
  expect(sent.reply).toBeNull()

  await setFakeAnthropicMode('ok')
  const first = await request.post(`/api/chat/messages/${sent.message.id}/retry`, {
    data: { profile: 'HERBERT' },
  })
  expect(first.status()).toBe(200)

  const second = await request.post(`/api/chat/messages/${sent.message.id}/retry`, {
    data: { profile: 'HERBERT' },
  })
  expect(second.status()).toBe(409)
  const body = (await second.json()) as { errors: { form: string } }
  expect(body.errors.form).toBe('O assistente já respondeu esta mensagem.')

  const messages = await listChatMessages(request)
  expect(messages.filter((message) => message.author === 'ASSISTANT')).toHaveLength(1)
})
