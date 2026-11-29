'use client'

import { Copy } from 'lucide-react'
import { useState } from 'react'
import { useToast } from '@/components/toast'
import { useBills } from '@/hooks/useBills'

/** "Copiar contas fixas do mês anterior" (FR-6, AC-9/AC-10). */
export function CopyFixedButton({ monthRef }: { monthRef: string }) {
  const { copyFixed } = useBills()
  const { notify } = useToast()
  const [busy, setBusy] = useState(false)

  async function handleCopy() {
    setBusy(true)
    const result = await copyFixed(monthRef)
    setBusy(false)

    if (!result.ok) {
      notify(result.errors.form ?? 'Não foi possível copiar as contas.')
      return
    }

    const { copied } = result.data
    notify(
      copied > 0
        ? `${copied} ${copied === 1 ? 'conta copiada' : 'contas copiadas'} do mês anterior.`
        : 'Nada para copiar no mês anterior.',
    )
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={busy}
      aria-busy={busy || undefined}
      className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-semibold text-zinc-200 transition-colors hover:border-zinc-600 hover:text-zinc-50 disabled:opacity-60"
    >
      <Copy size={16} aria-hidden />
      {busy ? 'Copiando...' : 'Copiar contas fixas do mês anterior'}
    </button>
  )
}
