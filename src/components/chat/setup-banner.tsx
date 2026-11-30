'use client'

import { KeyRound } from 'lucide-react'

/** Shown when the server has no ANTHROPIC_API_KEY (FR-6). Never renders key material. */
export function SetupBanner() {
  return (
    <div
      data-testid="chat-setup-banner"
      className="flex items-start gap-3 rounded-2xl border border-amber-400/50 bg-amber-400/10 px-4 py-3 text-sm text-amber-200"
    >
      <KeyRound size={18} className="mt-0.5 shrink-0" aria-hidden />
      <div className="space-y-1">
        <p className="font-bold">O assistente ainda não está configurado</p>
        <p className="leading-snug text-amber-200/90">
          Adicione (ou confira) <code className="rounded bg-black/30 px-1">ANTHROPIC_API_KEY</code> no
          arquivo <code className="rounded bg-black/30 px-1">.env</code> do servidor e reinicie o
          container. As mensagens já enviadas ficam salvas.
        </p>
      </div>
    </div>
  )
}
