'use client'

import { useCallback, useEffect, useState } from 'react'
import { requestJson } from '@/lib/client'
import type { ChatMessage, Profile } from '@/lib/types'

export const CHAT_POLL_INTERVAL_MS = 5000

export interface AssistantFailure {
  code: 'missing_key' | 'auth_error' | 'api_error'
  message: string
}

export interface SendResult {
  ok: boolean
  error?: string
}

export interface UseChatResult {
  messages: ChatMessage[]
  loading: boolean
  /** False when the server has no ANTHROPIC_API_KEY configured (FR-6). */
  configured: boolean
  /** A message is being saved / the assistant is thinking (FR-3). */
  sending: boolean
  /** Specific copy for a failed reply, when this session saw the failure (FR-7). */
  replyErrors: Record<string, string>
  /** User messages the server says still have no reply (FR-3, #21). */
  pendingReplyIds: string[]
  refresh: () => Promise<void>
  send: (content: string, profile: Profile) => Promise<SendResult>
  retry: (messageId: string, profile: Profile) => Promise<SendResult>
  remove: (messageId: string, profile: Profile) => Promise<SendResult>
}

interface ChatListResponse {
  messages: ChatMessage[]
  assistantConfigured: boolean
  pendingReplyIds: string[]
}

interface SendResponse {
  message: ChatMessage
  reply: ChatMessage | null
  assistantError: AssistantFailure | null
}

interface RetryResponse {
  reply: ChatMessage | null
  assistantError: AssistantFailure | null
}

/** Mirrors useTasks/useBills/useBalance: 5 s polling plus refetch on focus / visibility. */
export function useChat(): UseChatResult {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [configured, setConfigured] = useState(true)
  const [sending, setSending] = useState(false)
  const [replyErrors, setReplyErrors] = useState<Record<string, string>>({})
  const [pendingReplyIds, setPendingReplyIds] = useState<string[]>([])

  const refresh = useCallback(async () => {
    try {
      const response = await fetch('/api/chat/messages', { cache: 'no-store' })
      if (!response.ok) return
      const payload = (await response.json()) as ChatListResponse
      setMessages(payload.messages)
      setConfigured(payload.assistantConfigured)
      setPendingReplyIds(payload.pendingReplyIds ?? [])
    } catch {
      // Network hiccup: keep the last thread and retry on the next tick.
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh()
    }, CHAT_POLL_INTERVAL_MS)

    const onFocus = () => void refresh()
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void refresh()
    }

    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [refresh])

  const send = useCallback(
    async (content: string, profile: Profile): Promise<SendResult> => {
      setSending(true)
      const result = await requestJson<SendResponse>('/api/chat/messages', 'POST', {
        profile,
        content,
      })
      setSending(false)

      if (!result.ok) {
        return { ok: false, error: result.errors.form ?? 'Não foi possível enviar a mensagem.' }
      }

      const { message, assistantError } = result.data
      if (assistantError) {
        if (assistantError.code === 'missing_key' || assistantError.code === 'auth_error') {
          setConfigured(false)
        }
        setReplyErrors((current) => ({ ...current, [message.id]: assistantError.message }))
      } else {
        setReplyErrors((current) => {
          const next = { ...current }
          delete next[message.id]
          return next
        })
      }

      await refresh()
      return { ok: true }
    },
    [refresh],
  )

  const retry = useCallback(
    async (messageId: string, profile: Profile): Promise<SendResult> => {
      const result = await requestJson<RetryResponse>(
        `/api/chat/messages/${messageId}/retry`,
        'POST',
        { profile },
      )

      if (!result.ok) {
        // 409 means the reply already exists (or is being generated): refresh instead
        // of generating a duplicate (FR-7, #21).
        if (result.status === 409) {
          setReplyErrors((current) => {
            const next = { ...current }
            delete next[messageId]
            return next
          })
          await refresh()
          return { ok: true }
        }

        const error = result.errors.form ?? 'Não foi possível tentar novamente.'
        setReplyErrors((current) => ({ ...current, [messageId]: error }))
        return { ok: false, error }
      }

      if (result.data.assistantError) {
        if (result.data.assistantError.code === 'auth_error' || result.data.assistantError.code === 'missing_key') setConfigured(false)
        setReplyErrors((current) => ({ ...current, [messageId]: result.data.assistantError!.message }))
        return { ok: false, error: result.data.assistantError.message }
      }

      setReplyErrors((current) => {
        const next = { ...current }
        delete next[messageId]
        return next
      })
      await refresh()
      return { ok: true }
    },
    [refresh],
  )

  const remove = useCallback(
    async (messageId: string, profile: Profile): Promise<SendResult> => {
      const result = await requestJson<null>(`/api/chat/messages/${messageId}`, 'DELETE', {
        profile,
      })

      if (!result.ok) {
        return { ok: false, error: result.errors.form ?? 'Não foi possível excluir a mensagem.' }
      }

      setReplyErrors((current) => {
        const next = { ...current }
        delete next[messageId]
        return next
      })
      await refresh()
      return { ok: true }
    },
    [refresh],
  )

  return {
    messages,
    loading,
    configured,
    sending,
    replyErrors,
    pendingReplyIds,
    refresh,
    send,
    retry,
    remove,
  }
}
