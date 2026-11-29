// Pure money aggregation for the Contas tab (FR-2, AC-2). No Prisma or React imports here.

import { roundMoney } from './currency'
import type { Bill } from './types'

export interface BillSummary {
  total: number
  paid: number
  pending: number
  /** Paid share of the total, one decimal (68.5 for 850/1240). */
  percent: number
}

export function summarizeBills(bills: Array<Pick<Bill, 'amount' | 'status'>>): BillSummary {
  let total = 0
  let paid = 0

  for (const bill of bills) {
    total += bill.amount
    if (bill.status === 'PAGO') paid += bill.amount
  }

  const roundedTotal = roundMoney(total)
  const roundedPaid = roundMoney(paid)

  return {
    total: roundedTotal,
    paid: roundedPaid,
    pending: roundMoney(roundedTotal - roundedPaid),
    percent: roundedTotal > 0 ? Math.round((roundedPaid / roundedTotal) * 1000) / 10 : 0,
  }
}

/** "68,5% pago" / "100% pago" / "0% pago". */
export function formatPercent(percent: number): string {
  const rounded = Math.round(percent * 10) / 10
  const label = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1).replace('.', ',')
  return `${label}% pago`
}
