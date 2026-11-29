import { describe, expect, it } from 'vitest'
import {
  addMonthsToRef,
  clampDueDay,
  currentMonthRef,
  daysInMonth,
  dueDate,
  dueState,
  formatMonthRef,
  isDueSoon,
  isDueToday,
  isMonthRef,
  isOverdue,
  previousMonthRef,
} from './duedate'

describe('month references', () => {
  it('validates YYYY-MM', () => {
    expect(isMonthRef('2026-11')).toBe(true)
    expect(isMonthRef('2026-1')).toBe(false)
    expect(isMonthRef('2026-13')).toBe(false)
    expect(isMonthRef('26-11')).toBe(false)
    expect(isMonthRef(null)).toBe(false)
  })

  it('formats in pt-BR', () => {
    expect(formatMonthRef('2026-11')).toBe('Novembro 2026')
    expect(formatMonthRef('2027-01')).toBe('Janeiro 2027')
    expect(formatMonthRef('2026-03')).toBe('Março 2026')
  })

  it('derives the current month in São Paulo', () => {
    // 2026-12-01 01:00 UTC is still 2026-11-30 22:00 in São Paulo.
    expect(currentMonthRef(new Date('2026-12-01T01:00:00.000Z'))).toBe('2026-11')
    expect(currentMonthRef(new Date('2026-11-15T15:00:00.000Z'))).toBe('2026-11')
  })

  it('moves across year boundaries in both directions', () => {
    expect(addMonthsToRef('2026-11', 1)).toBe('2026-12')
    expect(addMonthsToRef('2026-12', 1)).toBe('2027-01')
    expect(addMonthsToRef('2026-01', -1)).toBe('2025-12')
    expect(addMonthsToRef('2026-11', 14)).toBe('2028-01')
    expect(previousMonthRef('2026-01')).toBe('2025-12')
    expect(previousMonthRef('2026-11')).toBe('2026-10')
  })
})

describe('month length and clamping', () => {
  it('knows the month lengths, including leap years', () => {
    expect(daysInMonth('2026-04')).toBe(30)
    expect(daysInMonth('2026-11')).toBe(30)
    expect(daysInMonth('2026-01')).toBe(31)
    expect(daysInMonth('2027-02')).toBe(28)
    expect(daysInMonth('2028-02')).toBe(29)
  })

  it('AC-8: clamps a 31st due day to the last day of shorter months', () => {
    expect(clampDueDay('2026-04', 31)).toBe(30)
    expect(clampDueDay('2027-02', 31)).toBe(28)
    expect(clampDueDay('2028-02', 31)).toBe(29)
    expect(clampDueDay('2026-01', 31)).toBe(31)
    expect(clampDueDay('2026-04', 0)).toBe(1)
  })

  it('AC-8: builds the clamped due date at the start of the local day', () => {
    expect(dueDate('2026-04', 31).toISOString()).toBe('2026-04-30T03:00:00.000Z')
    expect(dueDate('2026-11', 10).toISOString()).toBe('2026-11-10T03:00:00.000Z')
  })
})

describe('due state', () => {
  const now = new Date('2026-11-29T15:00:00.000Z') // Nov 29, 2026 12:00 in São Paulo

  it('AC-8: flags today', () => {
    expect(dueState('2026-11', 29, now)).toBe('today')
    expect(isDueToday('2026-11', 29, now)).toBe(true)
  })

  it('AC-8: flags past due days as overdue', () => {
    expect(dueState('2026-11', 10, now)).toBe('overdue')
    expect(isOverdue('2026-11', 10, now)).toBe(true)
  })

  it('AC-8: future due days are upcoming', () => {
    expect(dueState('2026-11', 30, now)).toBe('upcoming')
    expect(dueState('2026-12', 10, now)).toBe('upcoming')
  })

  it('AC-8: a clamped 31st is not overdue before the last day of the month', () => {
    // April 2026 has 30 days: due day 31 becomes April 30.
    expect(dueState('2026-04', 31, new Date('2026-04-29T15:00:00.000Z'))).toBe('upcoming')
    expect(dueState('2026-04', 31, new Date('2026-04-30T15:00:00.000Z'))).toBe('today')
    expect(dueState('2026-04', 31, new Date('2026-05-01T15:00:00.000Z'))).toBe('overdue')
  })

  it('treats a bill listed in a past month as overdue (assumption 7)', () => {
    expect(dueState('2026-10', 10, now)).toBe('overdue')
  })

  it('is not overdue minutes before the local midnight', () => {
    const lateNight = new Date('2026-11-30T02:00:00.000Z') // Nov 29, 23:00 in São Paulo
    expect(dueState('2026-11', 29, lateNight)).toBe('today')
    expect(dueState('2026-11', 30, lateNight)).toBe('upcoming')
  })
})

describe('isDueSoon', () => {
  const now = new Date('2026-11-29T15:00:00.000Z')

  it('covers today and anything already late, but not tomorrow', () => {
    expect(isDueSoon('2026-11', 29, now)).toBe(true)
    expect(isDueSoon('2026-11', 10, now)).toBe(true)
    expect(isDueSoon('2026-11', 30, now)).toBe(false)
    expect(isDueSoon('2026-12', 1, now)).toBe(false)
  })

  it('includes a bill due later today', () => {
    const morning = new Date('2026-11-29T12:00:00.000Z')
    expect(isDueSoon('2026-11', 29, morning)).toBe(true)
  })
})
