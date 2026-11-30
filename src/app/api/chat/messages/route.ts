import { NextResponse } from 'next/server'
import { generateAssistantReply } from '@/lib/assistant-client'
import {
  MISSING_KEY_MESSAGE,
  assistantConfig,
  assistantErrorCode,
  assistantErrorMessage,
  errorStatus,
} from '@/lib/assistant-config'
import { shouldTriggerReply, pendingReplyIds, validateChatInput } from '@/lib/chat'
import { chatRateLimiter } from '@/lib/chat-rate-limit'
import { prisma } from '@/lib/prisma'
import { CHAT_RATE_LIMIT_MESSAGE } from '@/lib/rate-limit'
import { toApiChatMessage } from '@/lib/serialize'
import { isProfile } from '@/lib/types'

export const dynamic = 'force-dynamic'

export async function GET() {
  const [messages, config] = await Promise.all([
    prisma.chatMessage.findMany({ orderBy: { createdAt: 'asc' } }),
    Promise.resolve(assistantConfig()),
  ])
  const payload = messages.map(toApiChatMessage)

  return NextResponse.json({
    messages: payload,
    assistantConfigured: config !== null,
    // Derived from the stored thread so the retry affordance survives reloads and
    // container restarts (#21).
    pendingReplyIds: pendingReplyIds(payload),
  })
}

/**
 * Saves the user message and generates the assistant reply (FR-3).
 * The reply is optional: without a key or on an API error the user message is
 * still stored and the response carries a friendly `assistantError`.
 */
export async function POST(request: Request) {
  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ errors: { form: 'Dados inválidos.' } }, { status: 400 })
  }

  if (!isProfile(body.profile)) {
    return NextResponse.json({ errors: { profile: 'Perfil inválido.' } }, { status: 400 })
  }
  if (!shouldTriggerReply(body.profile)) {
    return NextResponse.json(
      { errors: { profile: 'O assistente não envia mensagens por aqui.' } },
      { status: 400 },
    )
  }

  const validation = validateChatInput(body)
  if (!validation.ok) return NextResponse.json({ errors: validation.errors }, { status: 400 })

  // One assistant generation per send: the in-memory budget also covers the
  // missing-key case so an unconfigured install cannot hammer with retries.
  const decision = chatRateLimiter.consume()
  if (!decision.allowed) {
    return NextResponse.json({ errors: { form: CHAT_RATE_LIMIT_MESSAGE } }, { status: 429 })
  }

  const message = await prisma.chatMessage.create({
    data: { author: body.profile, content: validation.content },
  })
  const saved = toApiChatMessage(message)
  const config = assistantConfig()

  if (!config) {
    return NextResponse.json(
      {
        message: saved,
        reply: null,
        assistantError: { code: 'missing_key', message: MISSING_KEY_MESSAGE },
      },
      { status: 201 },
    )
  }

  try {
    const history = (await prisma.chatMessage.findMany({ orderBy: { createdAt: 'asc' } })).map(
      toApiChatMessage,
    )
    const text = await generateAssistantReply(config, history)
    const reply = await prisma.chatMessage.create({ data: { author: 'ASSISTANT', content: text } })

    return NextResponse.json(
      { message: saved, reply: toApiChatMessage(reply), assistantError: null },
      { status: 201 },
    )
  } catch (error) {
    const status = errorStatus(error)
    return NextResponse.json(
      {
        message: saved,
        reply: null,
        assistantError: { code: assistantErrorCode(status), message: assistantErrorMessage(status) },
      },
      { status: 201 },
    )
  }
}
