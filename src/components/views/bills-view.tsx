'use client'

import { useEffect } from 'react'
import { BillList } from '@/components/bills/bill-list'
import { CopyFixedButton } from '@/components/bills/copy-fixed-button'
import { MonthSwitcher } from '@/components/bills/month-switcher'
import { PaymentProgress } from '@/components/bills/payment-progress'
import { SummaryCards } from '@/components/bills/summary-cards'
import { useBills } from '@/hooks/useBills'
import { billsForMonth, sortBills } from '@/lib/bills'
import { currentMonthRef } from '@/lib/duedate'
import { summarizeBills } from '@/lib/summary'

export function BillsView() {
  const { bills, loading, monthRef, setMonthRef } = useBills()

  // Opening the tab always lands on the current month (FR-1, AC-1).
  useEffect(() => {
    setMonthRef(currentMonthRef())
  }, [setMonthRef])

  const monthBills = sortBills(billsForMonth(bills, monthRef))
  const summary = summarizeBills(monthBills)

  return (
    <div className="space-y-5 px-4 pt-4">
      <h1 className="text-center text-3xl font-black tracking-tight text-zinc-50">Contas do Mês</h1>

      <MonthSwitcher monthRef={monthRef} onChange={setMonthRef} />

      <SummaryCards summary={summary} loading={loading} />

      {monthBills.length > 0 && <PaymentProgress percent={summary.percent} />}

      <h2 className="text-xl font-bold text-zinc-50">Contas deste mês</h2>

      <BillList bills={monthBills} loading={loading} />

      {!loading && monthBills.length === 0 && <CopyFixedButton monthRef={monthRef} />}
    </div>
  )
}
