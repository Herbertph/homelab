import { describe, expect, it } from 'vitest'
import { addDays, addInterval, addMonths, nextOccurrence } from './recurrence'

// All dates below are UTC; household local time is UTC-3 (America/Sao_Paulo).

describe('nextOccurrence', () => {
  it('AC-9: keeps the future due date cadence when a weekly task is completed early', () => {
    // Monday 2026-11-30 09:00 local = 12:00 UTC; completed Sunday 2026-11-29.
    const previousDue = new Date('2026-11-30T12:00:00.000Z')
    const completedAt = new Date('2026-11-29T14:32:00.000Z')

    expect(nextOccurrence(previousDue, completedAt, 'SEMANAL').toISOString()).toBe(
      '2026-12-07T12:00:00.000Z',
    )
  })

  it('AC-10: counts from the completion date when the due date is already past', () => {
    const previousDue = new Date('2026-11-20T12:00:00.000Z')
    const completedAt = new Date('2026-11-29T14:32:00.000Z')

    expect(nextOccurrence(previousDue, completedAt, 'DIARIA').toISOString()).toBe(
      '2026-11-30T14:32:00.000Z',
    )
  })

  it('AC-10: counts from the completion date when there is no due date', () => {
    const completedAt = new Date('2026-11-29T14:32:00.000Z')

    expect(nextOccurrence(null, completedAt, 'QUINZENAL').toISOString()).toBe(
      '2026-12-13T14:32:00.000Z',
    )
  })

  it('treats a due date equal to the completion time as past', () => {
    const moment = new Date('2026-11-29T14:32:00.000Z')

    expect(nextOccurrence(moment, moment, 'DIARIA').toISOString()).toBe('2026-11-30T14:32:00.000Z')
  })

  it('MENSAL: adds one calendar month and keeps the wall-clock time', () => {
    const previousDue = new Date('2026-12-03T13:00:00.000Z')
    const completedAt = new Date('2026-11-29T14:32:00.000Z')

    expect(nextOccurrence(previousDue, completedAt, 'MENSAL').toISOString()).toBe(
      '2027-01-03T13:00:00.000Z',
    )
  })

  it('MENSAL: clamps the day when the target month is shorter', () => {
    expect(nextOccurrence(new Date('2027-01-31T12:00:00.000Z'), new Date('2027-01-30T12:00:00.000Z'), 'MENSAL').toISOString()).toBe(
      '2027-02-28T12:00:00.000Z',
    )
  })
})

describe('interval helpers', () => {
  it('maps each recurrence rule to its interval', () => {
    const base = new Date('2026-11-29T12:00:00.000Z')

    expect(addInterval(base, 'DIARIA').toISOString()).toBe('2026-11-30T12:00:00.000Z')
    expect(addInterval(base, 'SEMANAL').toISOString()).toBe('2026-12-06T12:00:00.000Z')
    expect(addInterval(base, 'QUINZENAL').toISOString()).toBe('2026-12-13T12:00:00.000Z')
    expect(addInterval(base, 'MENSAL').toISOString()).toBe('2026-12-29T12:00:00.000Z')
  })

  it('adds days without mutating the input', () => {
    const base = new Date('2026-11-29T12:00:00.000Z')

    expect(addDays(base, 3).toISOString()).toBe('2026-12-02T12:00:00.000Z')
    expect(base.toISOString()).toBe('2026-11-29T12:00:00.000Z')
  })

  it('adds months without mutating the input', () => {
    const base = new Date('2026-11-29T12:00:00.000Z')

    expect(addMonths(base, 2).toISOString()).toBe('2027-01-29T12:00:00.000Z')
    expect(base.toISOString()).toBe('2026-11-29T12:00:00.000Z')
  })
})
