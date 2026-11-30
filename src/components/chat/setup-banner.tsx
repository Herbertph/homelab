'use client'

import { KeyRound } from 'lucide-react'

/** Shown when the server has no ANTHROPIC_API_KEY (FR-6). Never renders key material. */
export function SetupBanner() {
  return (
    <div
      data-testid="chat-setup-banner"
      className="flex items-start gap-3 rounded-2xl border border-amber-400/50 bg-amber-400/10 px-4 py-3.5 text-amber-100"
    >
      <span
        aria-hidden
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-400/15 text-amber-300"
      >
        <KeyRound size={18} />
      </span>
      <div className="min-w-0 space-y-1">
        <p className="text-sm font-bold">O assistente ainda não está configurado</p>
        <p className="text-[13px] leading-snug break-words text-amber-200/90">
          Adicione (ou confira){' '}
          <code className="rounded bg-black/30 px-1">ANTHROPIC_API_KEY</code> no arquivo{' '}
          <code className="rounded bg-black/30 px-1">.env</code> do servidor e reinicie o
          container. As mensagens já enviadas ficam salvas.
        </p>
      </div>
    </div>
  )
}
