'use client'

import { formatPercent } from '@/lib/summary'

/** Progresso do pagamento (FR-2, AC-2). Hidden by the caller when the month is empty. */
export function PaymentProgress({ percent }: { percent: number }) {
  const width = Math.min(Math.max(percent, 0), 100)

  return (
    <div className="space-y-2 rounded-2xl border border-line bg-surface px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-zinc-300">Progresso do pagamento</p>
        <p className="text-sm font-bold text-emerald-400">{formatPercent(percent)}</p>
      </div>
      <div
        role="progressbar"
        aria-label="Progresso do pagamento"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={formatPercent(percent)}
        className="h-2.5 overflow-hidden rounded-full bg-line"
      >
        <div
          className="h-full rounded-full bg-emerald-500 transition-[width] duration-500"
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  )
}
