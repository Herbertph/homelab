// Pure workload balance metric (spec: homeops-workload-balance). No Prisma or React imports here.

import { PROFILE_LABELS, type Profile, type Task } from './types'

export const BALANCE_WINDOW_DAYS = 30

const DAY_MS = 24 * 60 * 60 * 1000

export type BalanceVerdict = 'equilibrado' | 'pendendo' | 'ajuda'

/** Minimal task shape the metric needs (Prisma rows fit after a cast). */
export interface BalanceTaskInput {
  id?: string
  status: Task['status']
  assignedTo: Task['assignedTo']
  completedBy: Profile | null
  completedAt?: Date | string | null
}

export interface BalanceSummary {
  herbert: number
  jessika: number
  total: number
  /** Share of counted tasks, rounded to one decimal (60 for 12 of 20). */
  herbertPct: number
  jessikaPct: number
  /** Absolute difference between the two shares, in percentage points. */
  diff: number
  verdict: BalanceVerdict
  /** Heavier side; null on a tie or with no data. */
  heaviest: Profile | null
  /** Lighter side, the one that "precisa de uma ajuda"; null on a tie. */
  needsHelp: Profile | null
  windowDays: number
}

function round1(value: number): number {
  return Math.round((value + Number.EPSILON) * 10) / 10
}

/** First instant included in the window (now minus `windowDays`). */
export function windowStart(now: Date, windowDays = BALANCE_WINDOW_DAYS): Date {
  return new Date(now.getTime() - windowDays * DAY_MS)
}

export function verdictFor(diff: number): BalanceVerdict {
  if (diff <= 10) return 'equilibrado'
  if (diff <= 25) return 'pendendo'
  return 'ajuda'
}

/**
 * Who the task counts for, if anyone:
 * - completed tasks count for `completedBy` when `completedAt` is inside the window;
 * - open tasks count for `assignedTo`, regardless of when they were created.
 */
function countedPerson(task: BalanceTaskInput, start: Date, now: Date): Profile | null {
  if (task.status === 'CONCLUIDA') {
    if (task.completedBy !== 'HERBERT' && task.completedBy !== 'JESSIKA') return null
    if (!task.completedAt) return null
    const completedAt = new Date(task.completedAt).getTime()
    if (Number.isNaN(completedAt)) return null
    if (completedAt < start.getTime() || completedAt > now.getTime()) return null
    return task.completedBy
  }

  if (task.assignedTo === 'HERBERT' || task.assignedTo === 'JESSIKA') return task.assignedTo
  return null
}

export function computeBalance(
  tasks: BalanceTaskInput[],
  now: Date = new Date(),
  windowDays = BALANCE_WINDOW_DAYS,
): BalanceSummary {
  const start = windowStart(now, windowDays)
  const counted = new Set<string>()

  let herbert = 0
  let jessika = 0

  for (const task of tasks) {
    const person = countedPerson(task, start, now)
    if (!person) continue
    if (task.id) {
      if (counted.has(task.id)) continue
      counted.add(task.id)
    }
    if (person === 'HERBERT') herbert += 1
    else jessika += 1
  }

  const total = herbert + jessika
  if (total === 0) {
    return {
      herbert: 0,
      jessika: 0,
      total: 0,
      herbertPct: 0,
      jessikaPct: 0,
      diff: 0,
      verdict: 'equilibrado',
      heaviest: null,
      needsHelp: null,
      windowDays,
    }
  }

  const herbertPct = round1((herbert / total) * 100)
  const jessikaPct = round1((jessika / total) * 100)
  const diff = round1(Math.abs(herbertPct - jessikaPct))
  const heaviest = herbert === jessika ? null : herbert > jessika ? 'HERBERT' : 'JESSIKA'

  return {
    herbert,
    jessika,
    total,
    herbertPct,
    jessikaPct,
    diff,
    verdict: verdictFor(diff),
    heaviest,
    needsHelp: heaviest === 'HERBERT' ? 'JESSIKA' : heaviest === 'JESSIKA' ? 'HERBERT' : null,
    windowDays,
  }
}

/** "60,0%" — always one decimal with a pt-BR comma. */
export function formatShare(pct: number): string {
  return `${pct.toFixed(1).replace('.', ',')}%`
}

/** Verdict copy shown in the banner (FR-2). */
export function verdictText(
  summary: Pick<BalanceSummary, 'verdict' | 'heaviest' | 'needsHelp'>,
): string {
  if (summary.verdict === 'pendendo' && summary.heaviest) {
    return `A balança está pendendo para ${PROFILE_LABELS[summary.heaviest]}`
  }
  if (summary.verdict === 'ajuda' && summary.needsHelp) {
    return `${PROFILE_LABELS[summary.needsHelp]} precisa de uma ajuda`
  }
  return 'Equilibrado'
}

/**
 * Beam tilt in degrees (always positive: the caller applies the direction).
 * Level at <= 10 pp, subtle between 10 and 25 pp, stronger above 25 pp.
 */
export function tiltDegrees(diff: number): number {
  if (diff <= 10) return 0
  if (diff <= 25) return round1(3 + (diff - 10) * 0.4)
  return round1(Math.min(14, 10 + (diff - 25) * 0.1))
}
