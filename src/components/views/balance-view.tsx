'use client'

import { motion } from 'framer-motion'
import { AlertTriangle, CheckCircle2, Scale } from 'lucide-react'
import { Avatar } from '@/components/avatar'
import { useBalance } from '@/hooks/useBalance'
import {
  formatShare,
  tiltDegrees,
  verdictText,
  type BalanceSummary,
  type BalanceVerdict,
} from '@/lib/balance'
import { cn } from '@/lib/cn'
import { PROFILE_LABELS, type Profile } from '@/lib/types'

const VERDICT_STYLES: Record<
  BalanceVerdict,
  { box: string; icon: typeof Scale }
> = {
  equilibrado: { box: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200', icon: CheckCircle2 },
  pendendo: { box: 'border-amber-400/50 bg-amber-400/10 text-amber-200', icon: Scale },
  ajuda: { box: 'border-red-500/60 bg-red-500/10 text-red-200', icon: AlertTriangle },
}

function VerdictBanner({ summary }: { summary: BalanceSummary }) {
  const style = VERDICT_STYLES[summary.verdict]
  const Icon = style.icon

  return (
    <div role="status" className={cn('flex items-start gap-3 rounded-2xl border px-4 py-3', style.box)}>
      <Icon size={18} className="mt-0.5 shrink-0" aria-hidden />
      <p className="text-sm font-bold leading-snug">{verdictText(summary)}</p>
    </div>
  )
}

function BalanceSide({ person, pct, count }: { person: Profile; pct: number; count: number }) {
  return (
    <div className="flex flex-1 flex-col items-center gap-1 text-center">
      <Avatar profile={person} className="h-9 w-9 text-sm" />
      <p className="text-sm font-semibold text-zinc-300">{PROFILE_LABELS[person]}</p>
      <p
        data-testid={`balance-${person.toLowerCase()}-pct`}
        className="text-2xl font-black tracking-tight text-zinc-50"
      >
        {formatShare(pct)}
      </p>
      <p className="text-xs text-zinc-400">
        {count} {count === 1 ? 'tarefa' : 'tarefas'}
      </p>
    </div>
  )
}

/** Decorative beam that tips towards the heavier side (AC-2/AC-4). */
function BalanceBeam({ summary }: { summary: BalanceSummary }) {
  const magnitude = tiltDegrees(summary.diff)
  const direction = summary.heaviest === 'HERBERT' ? -1 : summary.heaviest === 'JESSIKA' ? 1 : 0

  return (
    <div aria-hidden data-testid="balance-graphic" className="relative mt-1 h-24">
      <motion.div
        data-testid="balance-beam"
        initial={false}
        animate={{ rotate: magnitude * direction }}
        transition={{ type: 'spring', stiffness: 90, damping: 12 }}
        className="absolute inset-x-3 top-8 origin-center"
      >
        <div className="relative h-1.5 rounded-full bg-gradient-to-r from-blue-500/80 via-zinc-600 to-violet-500/80">
          <span className="absolute -top-2.5 left-0 h-5 w-5 rounded-full border-2 border-blue-400/80 bg-surface" />
          <span className="absolute -top-2.5 right-0 h-5 w-5 rounded-full border-2 border-violet-400/80 bg-surface" />
        </div>
      </motion.div>

      <div className="absolute top-11 left-1/2 h-7 w-px -translate-x-1/2 bg-zinc-700" />
      <div className="absolute bottom-2 left-1/2 h-2 w-20 -translate-x-1/2 rounded-full bg-zinc-800" />
    </div>
  )
}

function EmptyState() {
  return (
    <p className="mx-auto max-w-xs text-center text-sm leading-relaxed text-zinc-400">
      {"Marquem 'Peguei' nas tarefas para eu medir a balança ⚖️"}
    </p>
  )
}

function BalanceContent({ summary }: { summary: BalanceSummary }) {
  return (
    <div className="space-y-4">
      {summary.total > 0 && <VerdictBanner summary={summary} />}

      <section className="rounded-3xl border border-line bg-surface px-4 pt-5 pb-2">
        {summary.total === 0 ? (
          <div className="pb-3">
            <EmptyState />
          </div>
        ) : (
          <div className="flex items-start gap-2">
            <BalanceSide person="HERBERT" pct={summary.herbertPct} count={summary.herbert} />
            <BalanceSide person="JESSIKA" pct={summary.jessikaPct} count={summary.jessika} />
          </div>
        )}

        <BalanceBeam summary={summary} />
      </section>

      <p className="text-center text-xs text-zinc-500">
        Considerando os últimos {summary.windowDays} dias
      </p>
    </div>
  )
}

export function BalanceView() {
  const { balance, loading } = useBalance()

  return (
    <div className="space-y-5 px-4 pt-4">
      <h1 className="text-center text-2xl font-black tracking-tight text-zinc-50">
        Alguém está sobrecarregado?
      </h1>

      {loading || !balance ? (
        <div aria-hidden className="space-y-4">
          <div className="h-12 animate-pulse rounded-2xl border border-line bg-surface" />
          <div className="h-64 animate-pulse rounded-3xl border border-line bg-surface" />
        </div>
      ) : (
        <BalanceContent summary={balance} />
      )}
    </div>
  )
}
