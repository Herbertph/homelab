'use client'

import { motion } from 'framer-motion'
import { AlertTriangle, CheckCircle2, Scale, type LucideIcon } from 'lucide-react'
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
  { box: string; icon: string; Icon: LucideIcon }
> = {
  equilibrado: {
    box: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-100',
    icon: 'bg-emerald-500/15 text-emerald-300',
    Icon: CheckCircle2,
  },
  pendendo: {
    box: 'border-amber-400/50 bg-amber-400/10 text-amber-100',
    icon: 'bg-amber-400/15 text-amber-300',
    Icon: Scale,
  },
  ajuda: {
    box: 'border-red-500/60 bg-red-500/10 text-red-100 shadow-[0_0_24px_-12px_rgb(239_68_68/0.7)]',
    icon: 'bg-red-500/15 text-red-300',
    Icon: AlertTriangle,
  },
}

function VerdictBanner({ summary }: { summary: BalanceSummary }) {
  const tone = VERDICT_STYLES[summary.verdict]

  return (
    <div role="status" className={cn('flex items-center gap-3 rounded-2xl border p-4', tone.box)}>
      <span
        aria-hidden
        className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full', tone.icon)}
      >
        <tone.Icon size={20} />
      </span>
      <p className="min-w-0 flex-1 text-[15px] font-bold leading-snug">
        {verdictText(summary)}
      </p>
    </div>
  )
}

function BalanceSide({ person, pct, count }: { person: Profile; pct: number; count: number }) {
  return (
    <div className="flex flex-1 flex-col items-center gap-1.5 text-center">
      <Avatar profile={person} className="h-10 w-10 text-sm" />
      <p className="text-[13px] font-semibold text-zinc-300">{PROFILE_LABELS[person]}</p>
      <p
        data-testid={`balance-${person.toLowerCase()}-pct`}
        className="text-[28px] font-black leading-none tracking-tight tabular-nums text-zinc-50"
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
    <div aria-hidden data-testid="balance-graphic" className="relative mt-4 h-24">
      <div className="absolute bottom-1 left-1/2 h-2 w-24 -translate-x-1/2 rounded-full bg-zinc-800" />
      <div className="absolute bottom-2.5 left-1/2 h-8 w-px -translate-x-1/2 bg-gradient-to-b from-zinc-600 to-zinc-800" />

      <motion.div
        data-testid="balance-beam"
        initial={false}
        animate={{ rotate: magnitude * direction }}
        transition={{ type: 'spring', stiffness: 90, damping: 12 }}
        className="absolute inset-x-4 top-7 origin-center"
      >
        <div className="relative h-[3px] rounded-full bg-gradient-to-r from-blue-400/90 via-zinc-500/80 to-violet-400/90">
          <span className="absolute top-1/2 left-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-zinc-300" />
          <span className="absolute top-1/2 left-0 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-blue-400 bg-surface" />
          <span className="absolute top-1/2 right-0 h-5 w-5 translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-violet-400 bg-surface" />
        </div>
      </motion.div>
    </div>
  )
}

const EMPTY_TEXT = "Marquem 'Peguei' nas tarefas para eu medir a balança ⚖️"

function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-3 pb-1 text-center">
      <span
        aria-hidden
        className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface-2 text-zinc-400"
      >
        <Scale size={20} />
      </span>
      <p className="max-w-xs text-sm leading-relaxed text-zinc-400">{EMPTY_TEXT}</p>
    </div>
  )
}

function BalanceContent({ summary }: { summary: BalanceSummary }) {
  return (
    <div className="space-y-4">
      {summary.total > 0 && <VerdictBanner summary={summary} />}

      <section
        aria-label="Distribuição de tarefas"
        className="rounded-3xl border border-line bg-surface px-4 pt-5 pb-4"
      >
        {summary.total === 0 ? (
          <EmptyState />
        ) : (
          <div className="flex items-start gap-2">
            <BalanceSide person="HERBERT" pct={summary.herbertPct} count={summary.herbert} />
            <BalanceSide person="JESSIKA" pct={summary.jessikaPct} count={summary.jessika} />
          </div>
        )}

        <BalanceBeam summary={summary} />
      </section>

      <p className="text-center text-xs text-zinc-400">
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
        <div aria-busy="true" className="space-y-4">
          <span className="sr-only">Carregando a balança…</span>
          <div aria-hidden className="h-16 animate-pulse rounded-2xl border border-line bg-surface" />
          <div aria-hidden className="h-64 animate-pulse rounded-3xl border border-line bg-surface" />
        </div>
      ) : (
        <BalanceContent summary={balance} />
      )}
    </div>
  )
}
