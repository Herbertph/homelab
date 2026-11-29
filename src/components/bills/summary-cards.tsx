'use client'

import { Clock, PiggyBank, Wallet } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { formatCurrency } from '@/lib/currency'
import type { BillSummary } from '@/lib/summary'

interface SummaryCardProps {
  label: string
  value: number
  icon: LucideIcon
  tone: 'neutral' | 'emerald' | 'amber'
  loading: boolean
}

const toneStyles: Record<SummaryCardProps['tone'], { icon: string; value: string }> = {
  neutral: { icon: 'bg-zinc-500/15 text-zinc-300', value: 'text-zinc-50' },
  emerald: { icon: 'bg-emerald-500/15 text-emerald-400', value: 'text-emerald-400' },
  amber: { icon: 'bg-amber-400/15 text-amber-400', value: 'text-amber-400' },
}

function SummaryCard({ label, value, icon: Icon, tone, loading }: SummaryCardProps) {
  const styles = toneStyles[tone]
  return (
    <div className="flex min-w-0 flex-col items-center gap-1.5 rounded-2xl border border-line bg-surface px-2 py-4 text-center">
      <span
        aria-hidden
        className={`flex h-10 w-10 items-center justify-center rounded-full ${styles.icon}`}
      >
        <Icon size={18} />
      </span>
      <p className="text-[11px] font-medium text-zinc-400">{label}</p>
      {loading ? (
        <span aria-hidden className="mt-0.5 h-4 w-16 animate-pulse rounded bg-surface-2" />
      ) : (
        <p
          className={`text-[15px] font-extrabold leading-tight tabular-nums break-words ${styles.value}`}
        >
          {formatCurrency(value)}
        </p>
      )}
    </div>
  )
}

/** Total / Já Pago / Falta Pagar (FR-2, AC-2, mockup 03). */
export function SummaryCards({
  summary,
  loading = false,
}: {
  summary: BillSummary
  loading?: boolean
}) {
  return (
    <div
      role="group"
      aria-label="Resumo do mês"
      aria-busy={loading || undefined}
      className="grid grid-cols-3 gap-2"
    >
      <SummaryCard label="Total do Mês" value={summary.total} icon={Wallet} tone="neutral" loading={loading} />
      <SummaryCard label="Já Pago" value={summary.paid} icon={PiggyBank} tone="emerald" loading={loading} />
      <SummaryCard label="Falta Pagar" value={summary.pending} icon={Clock} tone="amber" loading={loading} />
    </div>
  )
}
