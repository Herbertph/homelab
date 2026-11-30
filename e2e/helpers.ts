import { expect, type APIRequestContext, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { currentMonthRef } from '../src/lib/duedate'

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
  return dayInSaoPaulo(0)
}

/** A day offset from today (negative = past) as YYYY-MM-DD in the household time zone. */
export function dayInSaoPaulo(offsetDays: number): string {
  const instant = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000)
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(instant)
}

interface ApiTaskOptions {
  title?: string
  description?: string | null
  category?: string
  priority?: string
  assignedTo?: string
  isRecurring?: boolean
  recurrenceRule?: string | null
  nextDueDate?: string | null
}

/** Seeds a task through the public API (setup only; the behaviour under test stays in the UI). */
export async function createTaskViaApi(request: APIRequestContext, options: ApiTaskOptions = {}) {
  const response = await request.post('/api/tasks', {
    data: {
      title: 'Tarefa',
      description: null,
      category: 'OUTROS',
      priority: 'NORMAL',
      assignedTo: 'NINGUEM',
      isRecurring: false,
      recurrenceRule: null,
      nextDueDate: null,
      ...options,
    },
  })
  expect(response.ok(), `POST /api/tasks failed with ${response.status()}`).toBeTruthy()
  return (await response.json()) as { task: { id: string; title: string } }
}

/** Removes every bill so each test starts from a clean month. */
export async function resetBills(request: APIRequestContext) {
  const response = await request.get('/api/bills')
  const { bills } = (await response.json()) as { bills: Array<{ id: string }> }
  for (const bill of bills) {
    await request.delete(`/api/bills/${bill.id}`)
  }
}

interface ApiBillOptions {
  title?: string
  amount?: number
  category?: string
  monthRef?: string
  dueDay?: number
  isFixed?: boolean
  notes?: string | null
}

export interface ApiBill {
  id: string
  title: string
  amount: number
  category: string
  monthRef: string
  dueDay: number
  isFixed: boolean
  status: string
  paidBy: string
  paidAt: string | null
  notes: string | null
}

/** Seeds a bill through the public API (setup only; UI behaviour stays in the page). */
export async function createBillViaApi(request: APIRequestContext, options: ApiBillOptions = {}) {
  const response = await request.post('/api/bills', {
    data: {
      title: 'Conta',
      amount: 100,
      category: 'OUTROS',
      monthRef: currentMonthRef(),
      dueDay: 10,
      isFixed: false,
      notes: null,
      ...options,
    },
  })
  expect(response.ok(), `POST /api/bills failed with ${response.status()}`).toBeTruthy()
  return (await response.json()) as { bill: ApiBill }
}

export async function payBillViaApi(
  request: APIRequestContext,
  id: string,
  profile: 'HERBERT' | 'JESSIKA' = 'HERBERT',
) {
  const response = await request.post(`/api/bills/${id}/pay`, { data: { profile } })
  expect(response.ok(), `POST /api/bills/${id}/pay failed with ${response.status()}`).toBeTruthy()
  return (await response.json()) as { bill: ApiBill; changed: boolean }
}

export async function listBills(request: APIRequestContext): Promise<ApiBill[]> {
  const response = await request.get('/api/bills')
  const { bills } = (await response.json()) as { bills: ApiBill[] }
  return bills
}

// ---------- Couple assistant helpers ----------

export const FAKE_ANTHROPIC_URL = process.env.FAKE_ANTHROPIC_URL ?? 'http://127.0.0.1:3900'
export const NO_KEY_BASE_URL = `http://127.0.0.1:${process.env.E2E_NO_KEY_PORT ?? '3124'}`

function runChatScript(script: string, args: string[], databaseUrl: string) {
  execFileSync(process.execPath, [script, ...args], {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: 'ignore',
  })
}

/** Wipes the chat table at the database level (assistant messages are undeletable via API). */
export function resetChatDatabase(databaseUrl = 'file:../data/e2e.db') {
  runChatScript('scripts/chat-reset.mjs', [], databaseUrl)
}

/** Seeds N deterministic messages (alternating authors) without calling the assistant. */
export function seedChatDatabase(count: number, databaseUrl = 'file:../data/e2e.db') {
  runChatScript('scripts/chat-seed.mjs', [String(count)], databaseUrl)
}

export async function resetFakeAnthropic() {
  await fetch(`${FAKE_ANTHROPIC_URL}/__reset`, { method: 'POST' })
}

export async function setFakeAnthropicMode(mode: 'ok' | 'auth' | 'overloaded') {
  await fetch(`${FAKE_ANTHROPIC_URL}/__mode`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ mode }),
  })
}

export interface FakeAnthropicRequest {
  model?: string
  system?: string
  messages: Array<{ role: 'user' | 'assistant'; content: string }>
  max_tokens?: number
}

export async function fakeAnthropicRequests(): Promise<FakeAnthropicRequest[]> {
  const response = await fetch(`${FAKE_ANTHROPIC_URL}/__state`)
  const state = (await response.json()) as { requests: FakeAnthropicRequest[] }
  return state.requests
}

export interface ChatMessagePayload {
  id: string
  author: string
  content: string
  createdAt: string
}

export async function listChatMessages(request: APIRequestContext): Promise<ChatMessagePayload[]> {
  const response = await request.get('/api/chat/messages')
  const payload = (await response.json()) as { messages: ChatMessagePayload[] }
  return payload.messages
}

export async function sendChatMessage(
  request: APIRequestContext,
  content: string,
  profile: 'HERBERT' | 'JESSIKA' = 'HERBERT',
) {
  const response = await request.post('/api/chat/messages', { data: { profile, content } })
  expect(response.ok(), `POST /api/chat/messages failed with ${response.status()}`).toBeTruthy()
  return (await response.json()) as {
    message: ChatMessagePayload
    reply: ChatMessagePayload | null
    assistantError: { code: string; message: string } | null
  }
}
