// Pure recurrence math (FR-6). No Prisma or React imports here.

import type { RecurrenceRule } from './types'

const DAY_MS = 24 * 60 * 60 * 1000

export const RECURRENCE_INTERVAL_DAYS: Record<Exclude<RecurrenceRule, 'MENSAL'>, number> = {
  DIARIA: 1,
  SEMANAL: 7,
  QUINZENAL: 14,
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS)
}

/** Adds calendar months, clamping the day to the last day of the target month. */
export function addMonths(date: Date, months: number): Date {
  const result = new Date(date.getTime())
  const day = result.getUTCDate()
  result.setUTCDate(1)
  result.setUTCMonth(result.getUTCMonth() + months)
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate()
  result.setUTCDate(Math.min(day, lastDay))
  return result
}

export function addInterval(date: Date, rule: RecurrenceRule): Date {
  return rule === 'MENSAL' ? addMonths(date, 1) : addDays(date, RECURRENCE_INTERVAL_DAYS[rule])
}

/**
 * Due date of the next occurrence of a recurring task (FR-6):
 * 1. previous due date in the future -> previous due + interval;
 * 2. previous due date missing or already past -> completion + interval.
 */
export function nextOccurrence(
  previousDue: Date | null | undefined,
  completedAt: Date,
  rule: RecurrenceRule,
): Date {
  const hasFutureDue = !!previousDue && previousDue.getTime() > completedAt.getTime()
  return addInterval(hasFutureDue ? (previousDue as Date) : completedAt, rule)
}
