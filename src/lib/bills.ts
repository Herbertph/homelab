// Pure bill list helpers (FR-3, FR-7). No Prisma or React imports here.

import { dueState, isDueSoon } from './duedate'
import type { Bill } from './types'

export function billsForMonth(bills: Bill[], monthRef: string): Bill[] {
  return bills.filter((bill) => bill.monthRef === monthRef)
}

/** Soonest due day first; paid bills keep their place so the list does not jump. */
export function sortBills(bills: Bill[]): Bill[] {
  return [...bills].sort((a, b) => a.dueDay - b.dueDay || a.title.localeCompare(b.title, 'pt-BR'))
}

/** Pending bills of `monthRef` that are due today or already overdue (FR-7 green dot). */
export function hasDueSoonBills(
  bills: Bill[],
  monthRef: string,
  now: Date | string = new Date(),
): boolean {
  return billsForMonth(bills, monthRef).some(
    (bill) => bill.status === 'PENDENTE' && isDueSoon(bill.monthRef, bill.dueDay, now),
  )
}

export function dueAlert(bill: Bill, now: Date | string = new Date()): 'today' | 'overdue' | null {
  if (bill.status === 'PAGO') return null
  const state = dueState(bill.monthRef, bill.dueDay, now)
  return state === 'upcoming' ? null : state
}
