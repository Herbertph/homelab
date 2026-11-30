'use client'

import { Send } from 'lucide-react'
import { useRef, useState } from 'react'
import { cn } from '@/lib/cn'
import { CHAT_MAX_USER_LENGTH, validateChatInput } from '@/lib/chat'

interface ChatInputProps {
  value: string
  onChange: (value: string) => void
  onSend: (content: string) => Promise<{ ok: boolean; error?: string }>
  sending: boolean
}

export function ChatInput({ value, onChange, onSend, sending }: ChatInputProps) {
  const [error, setError] = useState<string | null>(null)
  const valueRef = useRef(value)
  valueRef.current = value
  const length = value.length
  const tooLong = length > CHAT_MAX_USER_LENGTH

  async function submit() {
    const validation = validateChatInput({ content: value })
    if (!validation.ok) {
      setError(validation.errors.content ?? 'Não foi possível enviar.')
      return
    }

    setError(null)
    const result = await onSend(validation.content)
    if (!result.ok) {
      setError(result.error ?? 'Não foi possível enviar a mensagem.')
      return
    }
    // Keep whatever the user typed while the reply was being generated.
    if (valueRef.current === value) onChange('')
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
      className="space-y-1.5"
    >
      <label htmlFor="chat-input" className="sr-only">
        Sua mensagem
      </label>

      <div className="flex items-end gap-2">
        <textarea
          id="chat-input"
          name="content"
          rows={1}
          value={value}
          onChange={(event) => {
            if (error) setError(null)
            onChange(event.target.value)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              void submit()
            }
          }}
          placeholder="Escreva uma mensagem…"
          aria-invalid={Boolean(error) || tooLong}
          className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border border-line bg-surface-2 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/25 focus:outline-none"
        />

        <button
          type="submit"
          aria-label="Enviar"
          disabled={sending}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-violet-500 text-white shadow-lg shadow-violet-500/25 transition-colors hover:bg-violet-400 disabled:opacity-60"
        >
          <Send size={18} aria-hidden />
        </button>
      </div>

      <div className="flex items-center justify-between gap-2">
        {error ? (
          <p role="alert" className="text-xs text-red-400">
            {error}
          </p>
        ) : (
          <span />
        )}
        <p
          aria-hidden={length === 0}
          className={cn(
            'text-[11px] tabular-nums',
            tooLong ? 'font-bold text-red-400' : length > 1800 ? 'text-amber-300' : 'text-zinc-400',
          )}
        >
          {length}/{CHAT_MAX_USER_LENGTH}
        </p>
      </div>
    </form>
  )
}
