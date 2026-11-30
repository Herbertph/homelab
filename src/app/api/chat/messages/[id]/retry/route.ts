import { NextResponse } from 'next/server'
import { generateAssistantReply } from '@/lib/assistant-client'
import {
  MISSING_KEY_MESSAGE,
  assistantConfig,
  assistantErrorCode,
  assistantErrorMessage,
  errorStatus,
} from '@/lib/assistant-config'
import { pendingReplyIds, validateChatInput } from '@/lib/chat'
import { beginChatReply, endChatReply } from '@/lib/chat-inflight'
import { chatRateLimiter } from '@/lib/chat-rate-limit'
import { prisma } from '@/lib/prisma'
import { CHAT_RATE_LIMIT_MESSAGE } from '@/lib/rate-limit'
import { toApiChatMessage } from '@/lib/serialize'
import { isProfile } from '@/lib/types'

export const dynamic = 'force-dynamic'

type RouteContext = { params: Promise<{ id: string }> }

/**
 * Re-generates the reply for an already saved user message (FR-7): the message
 * itself is never duplicated, only the missing assistant reply is created.
 */
export async function POST(request: Request, { params }: RouteContext) {
  const { id } = await params

  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ errors: { form: 'Dados inválidos.' } }, { status: 400 })
  }

  if (!isProfile(body.profile)) {
    return NextResponse.json({ errors: { profile: 'Perfil inválido.' } }, { status: 400 })
  }

  const target = await prisma.chatMessage.findUnique({ where: { id } })
  if (!target) {
    return NextResponse.json({ errors: { form: 'Mensagem não encontrada.' } }, { status: 404 })
  }

  if (target.author === 'ASSISTANT') {
    return NextResponse.json(
      { errors: { form: 'Só mensagens do casal podem receber uma resposta.' } },
      { status: 400 },
    )
  }

  const validation = validateChatInput({ content: target.content })
  if (!validation.ok) {
    return NextResponse.json({ errors: validation.errors }, { status: 400 })
  }

  const history = (await prisma.chatMessage.findMany({ orderBy: { createdAt: 'asc' } })).map(
    toApiChatMessage,
  )

  // Idempotent retry (FR-7, #21): a reply already exists for this message, so the
  // caller only needs to refresh instead of generating a duplicate.
  if (!pendingReplyIds(history).includes(id)) {
    return NextResponse.json(
      { errors: { form: 'O assistente já respondeu esta mensagem.' } },
      { status: 409 },
    )
  }

  // Concurrent retries for the same message must not each call Anthropic and
  // append a reply (#20). The loser gets a friendly 409 without spending budget.
  if (!beginChatReply(id)) {
    return NextResponse.json(
      { errors: { form: 'Já estamos gerando uma resposta para esta mensagem. Tente novamente em instantes.' } },
      { status: 409 },
    )
  }

  try {
    const decision = chatRateLimiter.consume()
    if (!decision.allowed) {
      return NextResponse.json({ errors: { form: CHAT_RATE_LIMIT_MESSAGE } }, { status: 429 })
    }

    const config = assistantConfig()
    if (!config) {
      return NextResponse.json({
        reply: null,
        assistantError: { code: 'missing_key', message: MISSING_KEY_MESSAGE },
      })
    }

    try {
      const targetIndex = history.findIndex((message) => message.id === target.id)
      const context = targetIndex >= 0 ? history.slice(0, targetIndex + 1) : history
      const text = await generateAssistantReply(config, context)
      const reply = await prisma.chatMessage.create({ data: { author: 'ASSISTANT', content: text } })

      return NextResponse.json({ reply: toApiChatMessage(reply), assistantError: null })
    } catch (error) {
      const status = errorStatus(error)
      return NextResponse.json({
        reply: null,
        assistantError: { code: assistantErrorCode(status), message: assistantErrorMessage(status) },
      })
    }
  } finally {
    endChatReply(id)
  }
}
