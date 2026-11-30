'use client'

import { useCallback, useEffect, useState } from 'react'
import type { BalanceSummary } from '@/lib/balance'

export const BALANCE_POLL_INTERVAL_MS = 5000

export interface UseBalanceResult {
  balance: BalanceSummary | null
  loading: boolean
  refresh: () => Promise<void>
}

/** Mirrors useTasks/useBills: 5 s polling plus refetch on focus / visibility. */
export function useBalance(): UseBalanceResult {
  const [balance, setBalance] = useState<BalanceSummary | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const response = await fetch('/api/balance', { cache: 'no-store' })
      if (!response.ok) return
      const payload = (await response.json()) as { balance: BalanceSummary }
      setBalance(payload.balance)
    } catch {
      // Network hiccup: keep the last summary and retry on the next tick.
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh()
    }, BALANCE_POLL_INTERVAL_MS)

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

  return { balance, loading, refresh }
}
