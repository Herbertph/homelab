'use client'

import { motion } from 'framer-motion'
import { Sparkles, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Avatar } from '@/components/avatar'
import { cn } from '@/lib/cn'
import { formatDateTimeLabel } from '@/lib/dates'
import { CHAT_AUTHOR_LABELS, PROFILE_LABELS, type ChatMessage, type Profile } from '@/lib/types'

interface ChatBubbleProps {
  message: ChatMessage
  activeProfile: Profile | null
  deleting?: boolean
  onDelete: () => Promise<unknown>
}

function authorName(message: ChatMessage): string {
  if (message.author === 'ASSISTANT') return CHAT_AUTHOR_LABELS.ASSISTANT
  return PROFILE_LABELS[message.author]
}

export function ChatBubble({ message, activeProfile, deleting, onDelete }: ChatBubbleProps) {
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const assistant = message.author === 'ASSISTANT'
  const mine = !assistant && activeProfile === message.author
  async function handleDelete() {
    setError(null)
    const result = (await onDelete()) as { ok?: boolean; error?: string } | undefined
    if (result && result.ok === false) {
      setError(result.error ?? 'Não foi possível excluir a mensagem.')
      return
    }
    setConfirming(false)
  }

  if (message.author === 'ASSISTANT') {
    return (
      <motion.article
        layout
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-3.5"
      >
        <div className="mb-1.5 flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-300">
            <Sparkles size={14} aria-hidden />
          </span>
          <p className="text-xs font-bold text-emerald-300">{CHAT_AUTHOR_LABELS.ASSISTANT}</p>
          <p className="ml-auto text-[11px] text-zinc-500">
            {formatDateTimeLabel(message.createdAt)}
          </p>
        </div>
        <p className="text-sm leading-relaxed whitespace-pre-wrap text-zinc-100">{message.content}</p>
      </motion.article>
    )
  }

  return (
    <motion.article layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="space-y-1">
      <div className="flex items-start gap-2.5">
        <Avatar profile={message.author} className="mt-1 h-7 w-7 text-xs" />

        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center gap-2">
            <p className={cn('text-xs font-bold', mine ? 'text-zinc-100' : 'text-zinc-300')}>
              {authorName(message)}
            </p>
            <p className="text-[11px] text-zinc-500">{formatDateTimeLabel(message.createdAt)}</p>
            {mine && !confirming && (
              <button
                type="button"
                aria-label={`Excluir a mensagem de ${authorName(message)}`}
                onClick={() => setConfirming(true)}
                className="ml-auto rounded p-1 text-zinc-500 transition-colors hover:text-red-300"
              >
                <Trash2 size={13} aria-hidden />
              </button>
            )}
          </div>

          <div className="rounded-2xl rounded-tl-md border border-line bg-surface-2 px-3.5 py-2.5">
            <p className="text-sm leading-relaxed whitespace-pre-wrap text-zinc-100">
              {message.content}
            </p>
          </div>

          {mine && confirming && (
            <div className="mt-2 space-y-2 rounded-xl border border-red-500/40 bg-red-950/30 p-2.5">
              <p className="text-xs text-red-200">Excluir esta mensagem? A conversa continua sem ela.</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleting}
                  className="min-h-9 flex-1 rounded-lg bg-red-500 px-3 text-xs font-bold text-white disabled:opacity-60"
                >
                  Excluir
                </button>
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  className="min-h-9 flex-1 rounded-lg border border-line px-3 text-xs font-semibold text-zinc-300"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="mt-1 text-xs text-red-400">
              {error}
            </p>
          )}
        </div>
      </div>
    </motion.article>
  )
}

interface FailedReplyProps {
  error: string
  retrying: boolean
  onRetry: () => Promise<unknown>
}

/** Missing/failed assistant reply with the retry affordance (FR-6/FR-7). */
export function FailedReply({ error, retrying, onRetry }: FailedReplyProps) {
  return (
    <div className="ml-9 rounded-xl border border-red-500/40 bg-red-950/30 px-3 py-2.5">
      <p className="text-xs text-red-200">Não foi possível gerar a resposta.</p>
      <p className="mt-0.5 text-xs text-red-200/80">{error}</p>
      <button
        type="button"
        onClick={onRetry}
        disabled={retrying}
        className="mt-2 min-h-9 rounded-lg border border-red-400/50 px-3 text-xs font-bold text-red-100 transition-colors hover:bg-red-500/20 disabled:opacity-60"
      >
        {retrying ? 'Tentando...' : 'Tentar novamente'}
      </button>
    </div>
  )
}
