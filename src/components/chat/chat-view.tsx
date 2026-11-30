'use client'

import { motion } from 'framer-motion'
import { MessagesSquare, Sparkles } from 'lucide-react'
import { Fragment, useEffect, useState } from 'react'
import { ChatBubble, FailedReply } from '@/components/chat/chat-bubble'
import { ChatInput } from '@/components/chat/chat-input'
import { SetupBanner } from '@/components/chat/setup-banner'
import { useProfile } from '@/components/profile'
import { useToast } from '@/components/toast'
import { useChat } from '@/hooks/useChat'
import { CHAT_AUTHOR_LABELS } from '@/lib/types'

const STARTERS = [
  'Como foi o dia de vocês?',
  'Tivemos uma discussão sobre as contas',
  'Queria agradecer por algo do dia',
]

function EmptyState({ onPick }: { onPick: (text: string) => void }) {
  return (
    <div className="rounded-3xl border border-dashed border-line bg-surface/50 px-4 py-10 text-center">
      <span
        aria-hidden
        className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-violet-500/30 bg-violet-500/10 text-violet-300"
      >
        <MessagesSquare size={20} />
      </span>
      <p className="mt-3 text-sm font-semibold text-zinc-200">
        Compartilhem algo bom ou frustrante do dia…
      </p>
      <p className="mt-1 text-xs text-zinc-400">
        O assistente ajuda vocês a conversar com mais leveza.
      </p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {STARTERS.map((starter) => (
          <button
            key={starter}
            type="button"
            onClick={() => onPick(starter)}
            className="min-h-9 rounded-full border border-line bg-surface-2 px-3.5 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-violet-400/60 hover:text-zinc-100"
          >
            {starter}
          </button>
        ))}
      </div>
    </div>
  )
}

function TypingIndicator() {
  return (
    <div
      role="status"
      className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 px-3.5 py-3"
    >
      <Sparkles size={14} className="text-emerald-300" aria-hidden />
      <p className="text-[13px] font-semibold text-emerald-300">
        {CHAT_AUTHOR_LABELS.ASSISTANT} está pensando
      </p>
      <span className="flex gap-1" aria-hidden>
        {[0, 1, 2].map((index) => (
          <motion.span
            key={index}
            className="h-1.5 w-1.5 rounded-full bg-emerald-300"
            animate={{ opacity: [0.25, 1, 0.25] }}
            transition={{ duration: 1.1, repeat: Infinity, delay: index * 0.18 }}
          />
        ))}
      </span>
    </div>
  )
}

function ChatFooter() {
  return (
    <div className="mt-2 space-y-1 text-xs leading-snug text-zinc-400">
      <p>O assistente oferece sugestões e não substitui terapia ou ajuda profissional.</p>
      <p>As mensagens são enviadas à Anthropic para gerar as respostas.</p>
    </div>
  )
}

export function ChatView() {
  const { profile } = useProfile()
  const { notify } = useToast()
  const { messages, loading, configured, sending, replyErrors, pendingReplyIds, send, retry, remove } =
    useChat()
  const [draft, setDraft] = useState('')
  const [retryingId, setRetryingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  useEffect(() => {
    // The input bar and the bottom nav are fixed: scrolling to the document end keeps
    // the newest message above them (scrollIntoView would stop under the bar).
    const timer = window.setTimeout(() => {
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      window.scrollTo({
        top: document.documentElement.scrollHeight,
        behavior: reduceMotion ? 'auto' : 'smooth',
      })
    }, 60)
    return () => window.clearTimeout(timer)
  }, [messages.length, sending])

  async function handleSend(content: string) {
    if (!profile) return { ok: false, error: 'Escolha um perfil para enviar.' }
    return send(content, profile)
  }

  function handlePickStarter(text: string) {
    setDraft(text)
    requestAnimationFrame(() => document.getElementById('chat-input')?.focus())
  }

  async function handleRetry(messageId: string) {
    if (!profile) return
    setRetryingId(messageId)
    const result = await retry(messageId, profile)
    setRetryingId(null)
    if (!result.ok && result.error) notify(result.error)
  }

  async function handleDelete(messageId: string) {
    if (!profile) return { ok: false, error: 'Escolha um perfil para excluir.' }
    setDeletingId(messageId)
    const result = await remove(messageId, profile)
    setDeletingId(null)
    if (result.ok) notify('Mensagem excluída.')
    return result
  }

  const pending = new Set(pendingReplyIds)

  return (
    <>
      <div className="px-4 pt-4 pb-40">
        <h1 className="text-2xl font-black tracking-tight text-zinc-50">Casal</h1>

        <div className="mt-3 space-y-3">
          {!configured && <SetupBanner />}

          <section aria-label="Mensagens" aria-live="polite" className="space-y-4">
            {loading ? (
              <div aria-busy="true" className="space-y-3">
                <span className="sr-only">Carregando as mensagens…</span>
                <div
                  aria-hidden
                  className="h-16 animate-pulse rounded-2xl border border-line bg-surface"
                />
                <div
                  aria-hidden
                  className="h-24 animate-pulse rounded-2xl border border-line bg-surface"
                />
              </div>
            ) : messages.length === 0 ? (
              <EmptyState onPick={handlePickStarter} />
            ) : (
              messages.map((message) => (
                <Fragment key={message.id}>
                  <ChatBubble
                    message={message}
                    activeProfile={profile}
                    deleting={deletingId === message.id}
                    onDelete={() => handleDelete(message.id)}
                  />
                  {pending.has(message.id) && (
                    <FailedReply
                      error={replyErrors[message.id] ?? 'O assistente não respondeu a esta mensagem.'}
                      retrying={retryingId === message.id}
                      onRetry={() => handleRetry(message.id)}
                    />
                  )}
                </Fragment>
              ))
            )}

            {sending && <TypingIndicator />}
          </section>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-20">
        <div className="mx-auto w-full max-w-md border-t border-line/60 bg-ink/95 px-4 pt-3 pb-2 backdrop-blur">
          <ChatInput value={draft} onChange={setDraft} onSend={handleSend} sending={sending} />
          <ChatFooter />
        </div>
      </div>
    </>
  )
}
