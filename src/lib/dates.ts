// Time-zone helpers and pt-BR date formatting. No Prisma or React imports here.

export const TIME_ZONE = 'America/Sao_Paulo'

const DAY_MS = 24 * 60 * 60 * 1000

function timeZoneOffsetMs(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date)
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0)
  const asUtc = Date.UTC(
    part('year'),
    part('month') - 1,
    part('day'),
    part('hour') % 24,
    part('minute'),
    part('second'),
    date.getMilliseconds(),
  )
  return asUtc - date.getTime()
}

export function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value)
}

/** First instant of the local day in the household time zone. */
export function startOfDay(date: Date | string, timeZone = TIME_ZONE): Date {
  const value = toDate(date)
  const offset = timeZoneOffsetMs(value, timeZone)
  const shifted = new Date(value.getTime() + offset)
  return new Date(
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()) - offset,
  )
}

/** Inclusive last instant of the local day in the household time zone. */
export function endOfDay(date: Date | string, timeZone = TIME_ZONE): Date {
  return new Date(startOfDay(date, timeZone).getTime() + DAY_MS - 1)
}

/** YYYY-MM-DD key of the local day, used to compare "same day". */
export function dayKey(date: Date | string, timeZone = TIME_ZONE): string {
  const value = toDate(date)
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(value)
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function clock(date: Date): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

/** "Hoje, 18:30" / "Amanhã, 09:00" / "Seg, 09:00" / "03 de dez, 10:00" */
export function formatDateTimeLabel(value: Date | string, now: Date | string = new Date()): string {
  const date = toDate(value)
  const reference = toDate(now)
  const time = clock(date)
  const key = dayKey(date)

  if (key === dayKey(reference)) return `Hoje, ${time}`
  if (key === dayKey(new Date(reference.getTime() + DAY_MS))) return `Amanhã, ${time}`

  const diffDays = Math.round((startOfDay(date).getTime() - startOfDay(reference).getTime()) / DAY_MS)
  if (diffDays > 1 && diffDays < 7) {
    const weekday = new Intl.DateTimeFormat('pt-BR', { timeZone: TIME_ZONE, weekday: 'short' })
      .format(date)
      .replace('.', '')
    return `${capitalize(weekday)}, ${time}`
  }

  const dayMonth = new Intl.DateTimeFormat('pt-BR', {
    timeZone: TIME_ZONE,
    day: '2-digit',
    month: 'short',
  })
    .format(date)
    .replace('.', '')
  return `${dayMonth}, ${time}`
}

/** Value for `<input type="datetime-local">` in the household time zone. */
export function toDateTimeLocalValue(value: Date | string): string {
  const date = toDate(value)
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(date)
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}`
}

/** Parses `<input type="datetime-local">` (wall clock in the household time zone). */
export function fromDateTimeLocalValue(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value)
  if (!match) return null
  const [, year, month, day, hour, minute] = match
  const wallClockAsUtc = Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
  )
  if (Number.isNaN(wallClockAsUtc)) return null
  // The offset depends on the instant, so approximate then correct once.
  const guess = new Date(wallClockAsUtc)
  const offset = timeZoneOffsetMs(guess, TIME_ZONE)
  const result = new Date(wallClockAsUtc - offset)
  const corrected = timeZoneOffsetMs(result, TIME_ZONE)
  return corrected === offset ? result : new Date(wallClockAsUtc - corrected)
}
