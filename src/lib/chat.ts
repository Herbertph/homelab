// Pure chat rules (couple assistant). No Prisma, React or SDK imports here.

import type { ChatAuthor } from './types'

export const CHAT_MAX_USER_LENGTH = 2000
export const CHAT_MAX_REPLY_LENGTH = 4000
export const CHAT_CONTEXT_LIMIT = 30

export type AnthropicRole = 'user' | 'assistant'

export interface AnthropicMessage {
  role: AnthropicRole
  content: string
}

/** Minimal message shape the pure helpers need (Prisma rows and API payloads both fit). */
export interface ChatMessageLike {
  id?: string
  author: ChatAuthor
  content: string
  createdAt?: Date | string
}

export type ChatInputResult = { ok: true; content: string } | { ok: false; errors: Record<string, string> }

/** The assistant never replies to itself (FR-3). */
export function shouldTriggerReply(author: ChatAuthor): boolean {
  return author !== 'ASSISTANT'
}

export function validateChatInput(input: unknown): ChatInputResult {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>
  const content = typeof raw.content === 'string' ? raw.content.trim() : ''

  if (!content) {
    return { ok: false, errors: { content: 'Escreva uma mensagem.' } }
  }

  if (content.length > CHAT_MAX_USER_LENGTH) {
    return {
      ok: false,
      errors: {
        content: `A mensagem deve ter no máximo ${CHAT_MAX_USER_LENGTH} caracteres (atual: ${content.length}).`,
      },
    }
  }

  return { ok: true, content }
}

/**
 * System prompt + the last `limit` messages, oldest first, mapped to Anthropic
 * roles: both residents are "user", the assistant keeps "assistant".
 */
export function buildAnthropicMessages(
  history: ChatMessageLike[],
  limit = CHAT_CONTEXT_LIMIT,
): AnthropicMessage[] {
  return history
    .filter((message) => message.content.trim().length > 0)
    .slice(-Math.max(limit, 1))
    .map((message) => ({
      role: message.author === 'ASSISTANT' ? 'assistant' : 'user',
      content: message.content,
    }))
}

/** Keeps stored replies under the column cap without cutting a word mid-way when possible. */
export function trimAssistantReply(reply: string, limit = CHAT_MAX_REPLY_LENGTH): string {
  const trimmed = reply.trim()
  if (trimmed.length <= limit) return trimmed
  const cut = trimmed.slice(0, limit - 1)
  const lastSpace = cut.lastIndexOf(' ')
  const body = lastSpace > limit - 120 ? cut.slice(0, lastSpace) : cut
  return `${body.trimEnd()}…`
}

/**
 * Ids of user messages that still have no assistant reply after them (FR-3, #21).
 * The list endpoint derives this server-side so the "Tentar novamente" affordance
 * survives reloads and container restarts.
 */
export function pendingReplyIds(messages: ChatMessageLike[]): string[] {
  let lastAssistantIndex = -1

  messages.forEach((message, index) => {
    if (message.author === 'ASSISTANT') lastAssistantIndex = index
  })

  return messages
    .slice(lastAssistantIndex + 1)
    .filter((message) => message.author !== 'ASSISTANT' && Boolean(message.id))
    .map((message) => message.id as string)
}
