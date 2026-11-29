import { describe, expect, it } from 'vitest'
import {
  computeBalance,
  formatShare,
  tiltDegrees,
  verdictFor,
  verdictText,
  windowStart,
  type BalanceTaskInput,
} from './balance'

const NOW = new Date('2026-11-29T15:00:00.000Z') // Nov 29, 2026 12:00 in São Paulo
const DAY_MS = 24 * 60 * 60 * 1000

function assignedTo(person: BalanceTaskInput['assignedTo'], id: string): BalanceTaskInput {
  return { id, status: 'PENDENTE', assignedTo: person, completedBy: null, completedAt: null }
}

function completedBy(
  person: BalanceTaskInput['completedBy'],
  daysAgo: number,
  id: string,
): BalanceTaskInput {
  return {
    id,
    status: 'CONCLUIDA',
    assignedTo: 'NINGUEM',
    completedBy: person,
    completedAt: new Date(NOW.getTime() - daysAgo * DAY_MS),
  }
}

function many(person: BalanceTaskInput['assignedTo'], count: number, prefix: string) {
  return Array.from({ length: count }, (_, index) => assignedTo(person, `${prefix}-${index}`))
}

describe('computeBalance', () => {
  it('AC-6: returns an empty, balanced summary when nothing is counted', () => {
    expect(computeBalance([], NOW)).toEqual({
      herbert: 0,
      jessika: 0,
      total: 0,
      herbertPct: 0,
      jessikaPct: 0,
      diff: 0,
      verdict: 'equilibrado',
      heaviest: null,
      needsHelp: null,
      windowDays: 30,
    })
  })

  it('AC-2: 12 x 8 is 60,0% x 40,0% and tips towards Herbert', () => {
    const summary = computeBalance([...many('HERBERT', 12, 'h'), ...many('JESSIKA', 8, 'j')], NOW)

    expect(summary.herbert).toBe(12)
    expect(summary.jessika).toBe(8)
    expect(summary.total).toBe(20)
    expect(summary.herbertPct).toBe(60)
    expect(summary.jessikaPct).toBe(40)
    expect(summary.diff).toBe(20)
    expect(summary.verdict).toBe('pendendo')
    expect(summary.heaviest).toBe('HERBERT')
    expect(summary.needsHelp).toBe('JESSIKA')
    expect(verdictText(summary)).toBe('A balança está pendendo para Herbert')
  })

  it('AC-3: exactly 10 pp is balanced, just above is not', () => {
    const balanced = computeBalance([...many('HERBERT', 11, 'h'), ...many('JESSIKA', 9, 'j')], NOW)

    expect(balanced.herbertPct).toBe(55)
    expect(balanced.jessikaPct).toBe(45)
    expect(balanced.diff).toBe(10)
    expect(balanced.verdict).toBe('equilibrado')
    expect(verdictText(balanced)).toBe('Equilibrado')
    expect(tiltDegrees(balanced.diff)).toBe(0)
  })

  it('AC-4/AC-7: a 75 x 25 split names the lighter side as needing help', () => {
    const summary = computeBalance([...many('HERBERT', 15, 'h'), ...many('JESSIKA', 5, 'j')], NOW)

    expect(summary.herbertPct).toBe(75)
    expect(summary.jessikaPct).toBe(25)
    expect(summary.diff).toBe(50)
    expect(summary.verdict).toBe('ajuda')
    expect(summary.heaviest).toBe('HERBERT')
    expect(summary.needsHelp).toBe('JESSIKA')
    expect(verdictText(summary)).toBe('Jéssika precisa de uma ajuda')
  })

  it('AC-7: a single-sided month is 100,0% x 0,0% without division errors', () => {
    const summary = computeBalance(many('HERBERT', 5, 'h'), NOW)

    expect(summary.herbert).toBe(5)
    expect(summary.jessika).toBe(0)
    expect(summary.herbertPct).toBe(100)
    expect(summary.jessikaPct).toBe(0)
    expect(summary.diff).toBe(100)
    expect(summary.verdict).toBe('ajuda')
    expect(verdictText(summary)).toBe('Jéssika precisa de uma ajuda')
  })

  it('reports a tie as balanced with no heaviest side', () => {
    const summary = computeBalance([...many('HERBERT', 4, 'h'), ...many('JESSIKA', 4, 'j')], NOW)

    expect(summary.diff).toBe(0)
    expect(summary.verdict).toBe('equilibrado')
    expect(summary.heaviest).toBeNull()
    expect(summary.needsHelp).toBeNull()
    expect(verdictText(summary)).toBe('Equilibrado')
  })

  it('AC-5: counts completed tasks inside the 30-day window only', () => {
    const summary = computeBalance(
      [
        completedBy('HERBERT', 29, 'inside'),
        completedBy('HERBERT', 30, 'exactly-on-edge'),
        completedBy('HERBERT', 31, 'outside'),
        completedBy('JESSIKA', 1, 'recent'),
      ],
      NOW,
    )

    expect(summary.herbert).toBe(2)
    expect(summary.jessika).toBe(1)
  })

  it('AC-5: counts an old open task for whoever holds it now', () => {
    const old = assignedTo('JESSIKA', 'old-open')
    const summary = computeBalance([old], NOW)

    expect(summary.jessika).toBe(1)
  })

  it('AC-5: ignores tasks assigned to Ninguém and completions without a person', () => {
    const summary = computeBalance(
      [
        assignedTo('NINGUEM', 'nobody-assigned'),
        completedBy('HERBERT', 5, 'herbert'),
        { id: 'manual', status: 'CONCLUIDA', assignedTo: 'HERBERT', completedBy: null, completedAt: new Date(NOW.getTime() - DAY_MS) },
      ],
      NOW,
    )

    expect(summary.total).toBe(1)
    expect(summary.herbert).toBe(1)
  })

  it('counts a completed task for the completer, not the assignee (assumption 2)', () => {
    const summary = computeBalance(
      [
        {
          id: 'flipped',
          status: 'CONCLUIDA',
          assignedTo: 'HERBERT',
          completedBy: 'JESSIKA',
          completedAt: new Date(NOW.getTime() - DAY_MS),
        },
      ],
      NOW,
    )

    expect(summary.herbert).toBe(0)
    expect(summary.jessika).toBe(1)
  })

  it('counts each task at most once even if the input repeats it', () => {
    const task = assignedTo('HERBERT', 'twice')
    const summary = computeBalance([task, task, assignedTo('JESSIKA', 'once')], NOW)

    expect(summary.herbert).toBe(1)
    expect(summary.jessika).toBe(1)
    expect(summary.total).toBe(2)
  })

  it('ignores completed tasks whose date is missing or unparseable', () => {
    const summary = computeBalance(
      [
        { id: 'no-date', status: 'CONCLUIDA', assignedTo: 'NINGUEM', completedBy: 'HERBERT', completedAt: null },
        { id: 'bad-date', status: 'CONCLUIDA', assignedTo: 'NINGUEM', completedBy: 'HERBERT', completedAt: 'nope' },
      ],
      NOW,
    )

    expect(summary.total).toBe(0)
  })

  it('honours a custom window length', () => {
    const summary = computeBalance([completedBy('HERBERT', 3, 'a')], NOW, 2)

    expect(summary.total).toBe(0)
    expect(summary.windowDays).toBe(2)
  })
})

describe('verdictFor (AC-3/AC-4 boundaries)', () => {
  it('is balanced up to and including 10 pp', () => {
    expect(verdictFor(0)).toBe('equilibrado')
    expect(verdictFor(10)).toBe('equilibrado')
  })

  it('tips between 10 and 25 pp', () => {
    expect(verdictFor(10.1)).toBe('pendendo')
    expect(verdictFor(10.2)).toBe('pendendo')
    expect(verdictFor(25)).toBe('pendendo')
  })

  it('asks for help above 25 pp', () => {
    expect(verdictFor(25.1)).toBe('ajuda')
    expect(verdictFor(50)).toBe('ajuda')
  })
})

describe('formatShare', () => {
  it('always shows one decimal with a comma', () => {
    expect(formatShare(60)).toBe('60,0%')
    expect(formatShare(40)).toBe('40,0%')
    expect(formatShare(0)).toBe('0,0%')
    expect(formatShare(100)).toBe('100,0%')
    expect(formatShare(33.3)).toBe('33,3%')
  })
})

describe('tiltDegrees', () => {
  it('stays level up to 10 pp', () => {
    expect(tiltDegrees(0)).toBe(0)
    expect(tiltDegrees(10)).toBe(0)
  })

  it('tilts subtly between 10 and 25 pp and stronger above 25 pp', () => {
    expect(tiltDegrees(20)).toBeGreaterThan(0)
    expect(tiltDegrees(25)).toBeGreaterThan(tiltDegrees(20))
    expect(tiltDegrees(50)).toBeGreaterThan(tiltDegrees(25))
  })

  it('caps the tilt so the graphic never breaks the layout', () => {
    expect(tiltDegrees(100)).toBeLessThanOrEqual(14)
  })
})

describe('windowStart', () => {
  it('is exactly 30 days before now by default', () => {
    expect(windowStart(NOW).toISOString()).toBe('2026-10-30T15:00:00.000Z')
  })
})
