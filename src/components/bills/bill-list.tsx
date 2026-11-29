'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { Receipt } from 'lucide-react'
import { BillRow } from '@/components/bills/bill-row'
import { ListSkeleton } from '@/components/task-list'
import type { Bill } from '@/lib/types'

interface BillListProps {
  bills: Bill[]
  loading: boolean
}

export function BillList({ bills, loading }: BillListProps) {
  if (loading) return <ListSkeleton />

  if (bills.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-surface/50 px-4 py-12 text-center">
        <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface-2 text-zinc-500">
          <Receipt size={18} aria-hidden />
        </span>
        <p className="mt-3 text-sm leading-relaxed text-zinc-400">
          Nenhuma conta neste mês. Toque em + para adicionar.
        </p>
      </div>
    )
  }

  return (
    <ul className="space-y-3.5">
      <AnimatePresence initial={false}>
        {bills.map((bill) => (
          <motion.li
            key={bill.id}
            layout
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97 }}
          >
            <BillRow bill={bill} />
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  )
}
