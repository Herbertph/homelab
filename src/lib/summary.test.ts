import { describe, expect, it } from 'vitest'
import { formatPercent, summarizeBills } from './summary'
import type { Bill } from './types'

function bill(amount: number, status: Bill['status']): Pick<Bill, 'amount' | 'status'> {
  return { amount, status }
}

describe('summarizeBills', () => {
  it('AC-2: totals, paid, pending and the paid share', () => {
    const summary = summarizeBills([
      bill(245.9, 'PAGO'),
      bill(119.9, 'PENDENTE'),
      bill(850, 'PAGO'),
      bill(89.5, 'PENDENTE'),
    ])

    expect(summary.total).toBeCloseTo(1305.3, 2)
    expect(summary.paid).toBeCloseTo(1095.9, 2)
    expect(summary.pending).toBeCloseTo(209.4, 2)
  })

  it('AC-2: 850 paid of 1240 total is 68,5%', () => {
    const summary = summarizeBills([bill(850, 'PAGO'), bill(390, 'PENDENTE')])

    expect(summary.total).toBe(1240)
    expect(summary.paid).toBe(850)
    expect(summary.pending).toBe(390)
    expect(summary.percent).toBe(68.5)
  })

  it('returns zeros for an empty month', () => {
    expect(summarizeBills([])).toEqual({ total: 0, paid: 0, pending: 0, percent: 0 })
  })

  it('is 0% when nothing is paid and 100% when everything is', () => {
    expect(summarizeBills([bill(10, 'PENDENTE'), bill(90, 'PENDENTE')]).percent).toBe(0)
    expect(summarizeBills([bill(10, 'PAGO'), bill(90, 'PAGO')]).percent).toBe(100)
  })

  it('does not leak floating-point noise into the totals', () => {
    const summary = summarizeBills([bill(0.1, 'PENDENTE'), bill(0.2, 'PENDENTE')])

    expect(summary.total).toBe(0.3)
    expect(summary.pending).toBe(0.3)
  })
})

describe('formatPercent', () => {
  it('AC-2: renders one decimal with a pt-BR comma', () => {
    expect(formatPercent(68.5)).toBe('68,5% pago')
    expect(formatPercent(33.3)).toBe('33,3% pago')
  })

  it('drops the decimal for whole numbers', () => {
    expect(formatPercent(0)).toBe('0% pago')
    expect(formatPercent(100)).toBe('100% pago')
    expect(formatPercent(50)).toBe('50% pago')
  })
})
