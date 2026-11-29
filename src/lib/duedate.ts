// Pure month/due-date math for bills (FR-1, FR-3, AC-8). No Prisma or React imports here.

import { dayKey, endOfDay, startOfDay, toDate } from './dates'

const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]

export type DueState = 'today' | 'overdue' | 'upcoming'

/** Validates a `YYYY-MM` reference. */
export function isMonthRef(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
}

export function parseMonthRef(monthRef: string): { year: number; month: number } | null {
  if (!isMonthRef(monthRef)) return null
  const [year, month] = monthRef.split('-').map(Number)
  return { year, month }
}

export function toMonthRef(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`
}

/** Month of "now" in the household time zone. */
export function currentMonthRef(now: Date | string = new Date()): string {
  return dayKey(now).slice(0, 7)
}

export function addMonthsToRef(monthRef: string, delta: number): string {
  const parsed = parseMonthRef(monthRef)
  if (!parsed) throw new Error(`Invalid monthRef: ${monthRef}`)
  const zeroBased = parsed.year * 12 + (parsed.month - 1) + delta
  const year = Math.floor(zeroBased / 12)
  const month = (zeroBased % 12) + 1
  return toMonthRef(year, month)
}

export function previousMonthRef(monthRef: string): string {
  return addMonthsToRef(monthRef, -1)
}

export function daysInMonth(monthRef: string): number {
  const parsed = parseMonthRef(monthRef)
  if (!parsed) return 0
  return new Date(Date.UTC(parsed.year, parsed.month, 0)).getUTCDate()
}

/** dueDay clamped to the month length (31 in April becomes 30, Feb 31 becomes 28/29). */
export function clampDueDay(monthRef: string, dueDay: number): number {
  const length = daysInMonth(monthRef)
  if (length === 0) return dueDay
  return Math.min(Math.max(Math.trunc(dueDay), 1), length)
}

/** Start of the due day in America/Sao_Paulo, with the month-length clamp applied. */
export function dueDate(monthRef: string, dueDay: number): Date {
  const parsed = parseMonthRef(monthRef)
  if (!parsed) throw new Error(`Invalid monthRef: ${monthRef}`)
  const day = clampDueDay(monthRef, dueDay)
  // Midday UTC is safely inside the local day in São Paulo (UTC-3).
  return startOfDay(new Date(Date.UTC(parsed.year, parsed.month - 1, day, 12)))
}

export function dueState(monthRef: string, dueDay: number, now: Date | string = new Date()): DueState {
  const reference = toDate(now)
  const due = dueDate(monthRef, dueDay)
  if (dayKey(due) === dayKey(reference)) return 'today'
  return due.getTime() < startOfDay(reference).getTime() ? 'overdue' : 'upcoming'
}

export function isDueToday(monthRef: string, dueDay: number, now: Date | string = new Date()): boolean {
  return dueState(monthRef, dueDay, now) === 'today'
}

export function isOverdue(monthRef: string, dueDay: number, now: Date | string = new Date()): boolean {
  return dueState(monthRef, dueDay, now) === 'overdue'
}

/** Due today counts as "soon": the last calendar day before the bill is late. */
export function isDueSoon(monthRef: string, dueDay: number, now: Date | string = new Date()): boolean {
  return dueDate(monthRef, dueDay).getTime() <= endOfDay(toDate(now)).getTime()
}

/** "Novembro 2026" */
export function formatMonthRef(monthRef: string): string {
  const parsed = parseMonthRef(monthRef)
  if (!parsed) return monthRef
  return `${MONTH_NAMES[parsed.month - 1]} ${parsed.year}`
}
