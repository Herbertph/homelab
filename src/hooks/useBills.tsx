'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { requestJson, type RequestResult } from '@/lib/client'
import { currentMonthRef } from '@/lib/duedate'
import type { Bill, BillCategory, Profile } from '@/lib/types'

export const BILLS_POLL_INTERVAL_MS = 5000

export interface BillPayload {
  title: string
  amount: number
  category: BillCategory
  monthRef: string
  dueDay: number
  isFixed: boolean
  notes: string | null
}

export interface PayResult {
  bill: Bill
  /** False when the bill was already in the target state (idempotent request). */
  changed: boolean
}

export interface CopyResult {
  copied: number
  bills: Bill[]
}

interface BillsContextValue {
  bills: Bill[]
  loading: boolean
  /** Month shown on the Contas tab (YYYY-MM). */
  monthRef: string
  setMonthRef: (monthRef: string) => void
  refresh: () => Promise<void>
  createBill: (payload: BillPayload) => Promise<RequestResult<Bill>>
  updateBill: (id: string, payload: BillPayload) => Promise<RequestResult<Bill>>
  deleteBill: (id: string) => Promise<RequestResult<null>>
  payBill: (id: string, profile: Profile) => Promise<RequestResult<PayResult>>
  unpayBill: (id: string) => Promise<RequestResult<PayResult>>
  copyFixed: (monthRef: string) => Promise<RequestResult<CopyResult>>
}

const BillsContext = createContext<BillsContextValue | null>(null)

export function BillsProvider({ children }: { children: React.ReactNode }) {
  const [bills, setBills] = useState<Bill[]>([])
  const [loading, setLoading] = useState(true)
  const [monthRef, setMonthRef] = useState(() => currentMonthRef())

  const refresh = useCallback(async () => {
    try {
      // The whole list is small (< 50 bills/month) and lets the tab indicator
      // reflect the current month even while another month is being viewed.
      const response = await fetch('/api/bills', { cache: 'no-store' })
      if (!response.ok) return
      const payload = (await response.json()) as { bills: Bill[] }
      setBills(payload.bills)
    } catch {
      // Network hiccup: keep the last known list and try again on the next tick.
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh()
    }, BILLS_POLL_INTERVAL_MS)

    const onFocus = () => void refresh()
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void refresh()
    }

    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [refresh])

  const createBill = useCallback(
    async (payload: BillPayload) => {
      const result = await requestJson<{ bill: Bill }>('/api/bills', 'POST', payload)
      if (result.ok) await refresh()
      return result.ok ? { ok: true as const, data: result.data.bill } : result
    },
    [refresh],
  )

  const updateBill = useCallback(
    async (id: string, payload: BillPayload) => {
      const result = await requestJson<{ bill: Bill }>(`/api/bills/${id}`, 'PATCH', payload)
      if (result.ok) await refresh()
      return result.ok ? { ok: true as const, data: result.data.bill } : result
    },
    [refresh],
  )

  const deleteBill = useCallback(
    async (id: string) => {
      const result = await requestJson<null>(`/api/bills/${id}`, 'DELETE')
      if (result.ok) await refresh()
      return result
    },
    [refresh],
  )

  const payBill = useCallback(
    async (id: string, profile: Profile) => {
      const result = await requestJson<PayResult>(`/api/bills/${id}/pay`, 'POST', { profile })
      if (result.ok) await refresh()
      return result
    },
    [refresh],
  )

  const unpayBill = useCallback(
    async (id: string) => {
      const result = await requestJson<PayResult>(`/api/bills/${id}/unpay`, 'POST')
      if (result.ok) await refresh()
      return result
    },
    [refresh],
  )

  const copyFixed = useCallback(
    async (targetMonthRef: string) => {
      const result = await requestJson<CopyResult>('/api/bills/copy-fixed', 'POST', {
        monthRef: targetMonthRef,
      })
      if (result.ok) await refresh()
      return result
    },
    [refresh],
  )

  const value = useMemo(
    () => ({
      bills,
      loading,
      monthRef,
      setMonthRef,
      refresh,
      createBill,
      updateBill,
      deleteBill,
      payBill,
      unpayBill,
      copyFixed,
    }),
    [bills, loading, monthRef, refresh, createBill, updateBill, deleteBill, payBill, unpayBill, copyFixed],
  )

  return <BillsContext.Provider value={value}>{children}</BillsContext.Provider>
}

export function useBills(): BillsContextValue {
  const context = useContext(BillsContext)
  if (!context) throw new Error('useBills must be used inside BillsProvider')
  return context
}
