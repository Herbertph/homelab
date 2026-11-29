import { describe, expect, it } from 'vitest'
import { billsForMonth, dueAlert, hasDueSoonBills, sortBills } from './bills'
import type { Bill } from './types'

function makeBill(overrides: Partial<Bill> = {}): Bill {
  return {
    id: overrides.id ?? Math.random().toString(36).slice(2),
    title: 'Conta',
    amount: 100,
    category: 'OUTROS',
    monthRef: '2026-11',
    dueDay: 10,
    isFixed: false,
    status: 'PENDENTE',
    paidBy: 'NINGUEM',
    paidAt: null,
    notes: null,
    createdAt: '2026-11-01T12:00:00.000Z',
    ...overrides,
  }
}

const NOW = new Date('2026-11-29T15:00:00.000Z')

describe('billsForMonth', () => {
  it('keeps only the requested month', () => {
    const bills = [makeBill({ id: 'a', monthRef: '2026-10' }), makeBill({ id: 'b', monthRef: '2026-11' })]

    expect(billsForMonth(bills, '2026-11').map((bill) => bill.id)).toEqual(['b'])
    expect(billsForMonth(bills, '2026-12')).toEqual([])
  })
})

describe('sortBills', () => {
  it('orders by due day and does not mutate the input', () => {
    const bills = [makeBill({ id: 'later', dueDay: 20 }), makeBill({ id: 'first', dueDay: 5 })]

    expect(sortBills(bills).map((bill) => bill.id)).toEqual(['first', 'later'])
    expect(bills.map((bill) => bill.id)).toEqual(['later', 'first'])
  })
})

describe('hasDueSoonBills (FR-7)', () => {
  it('AC-11: true when a pending bill of the month is due today or overdue', () => {
    expect(hasDueSoonBills([makeBill({ dueDay: 29 })], '2026-11', NOW)).toBe(true)
    expect(hasDueSoonBills([makeBill({ dueDay: 10 })], '2026-11', NOW)).toBe(true)
  })

  it('AC-11: false when the bill is paid or still in the future', () => {
    expect(hasDueSoonBills([makeBill({ dueDay: 10, status: 'PAGO' })], '2026-11', NOW)).toBe(false)
    expect(hasDueSoonBills([makeBill({ dueDay: 30 })], '2026-11', NOW)).toBe(false)
  })

  it('AC-11: ignores bills of other months', () => {
    expect(hasDueSoonBills([makeBill({ monthRef: '2026-10', dueDay: 10 })], '2026-11', NOW)).toBe(false)
    expect(hasDueSoonBills([], '2026-11', NOW)).toBe(false)
  })
})

describe('dueAlert (FR-3)', () => {
  it('AC-8: alerts only for pending bills, today or overdue', () => {
    expect(dueAlert(makeBill({ dueDay: 29 }), NOW)).toBe('today')
    expect(dueAlert(makeBill({ dueDay: 10 }), NOW)).toBe('overdue')
    expect(dueAlert(makeBill({ dueDay: 30 }), NOW)).toBeNull()
    expect(dueAlert(makeBill({ dueDay: 10, status: 'PAGO' }), NOW)).toBeNull()
  })
})
