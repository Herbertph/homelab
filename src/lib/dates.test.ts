import { describe, expect, it } from 'vitest'
import {
  dayKey,
  endOfDay,
  formatDateTimeLabel,
  fromDateTimeLocalValue,
  startOfDay,
  toDateTimeLocalValue,
} from './dates'

describe('day bounds in America/Sao_Paulo', () => {
  it('starts and ends the local day in UTC-3', () => {
    // 2026-11-29 12:00 local (15:00 UTC)
    const now = new Date('2026-11-29T15:00:00.000Z')

    expect(startOfDay(now).toISOString()).toBe('2026-11-29T03:00:00.000Z')
    expect(endOfDay(now).toISOString()).toBe('2026-11-30T02:59:59.999Z')
  })

  it('keeps a late local evening on the same local day', () => {
    // 2026-11-29 23:30 local = 2026-11-30 02:30 UTC
    expect(dayKey(new Date('2026-11-30T02:30:00.000Z'))).toBe('2026-11-29')
  })
})

describe('formatDateTimeLabel', () => {
  const now = new Date('2026-11-29T15:00:00.000Z')

  it('labels today', () => {
    expect(formatDateTimeLabel(new Date('2026-11-29T21:30:00.000Z'), now)).toBe('Hoje, 18:30')
  })

  it('labels tomorrow', () => {
    expect(formatDateTimeLabel(new Date('2026-11-30T12:00:00.000Z'), now)).toBe('Amanhã, 09:00')
  })

  it('labels the weekday within the next week', () => {
    // Tuesday 2026-12-01 09:00 local
    expect(formatDateTimeLabel(new Date('2026-12-01T12:00:00.000Z'), now)).toBe('Ter, 09:00')
  })

  it('labels day and month beyond a week', () => {
    const distant = new Date('2026-12-10T13:00:00.000Z')
    expect(formatDateTimeLabel(distant, now)).toBe('10 de dez, 10:00')
  })
})

describe('datetime-local conversion', () => {
  it('formats an instant as local wall clock', () => {
    expect(toDateTimeLocalValue(new Date('2026-12-03T13:00:00.000Z'))).toBe('2026-12-03T10:00')
  })

  it('parses local wall clock back to the same instant', () => {
    expect(fromDateTimeLocalValue('2026-12-03T10:00')?.toISOString()).toBe('2026-12-03T13:00:00.000Z')
  })

  it('round-trips through the input value', () => {
    const value = new Date('2026-11-30T12:00:00.000Z')
    const parsed = fromDateTimeLocalValue(toDateTimeLocalValue(value))
    expect(parsed?.toISOString()).toBe(value.toISOString())
  })

  it('rejects malformed input', () => {
    expect(fromDateTimeLocalValue('not-a-date')).toBeNull()
  })
})
