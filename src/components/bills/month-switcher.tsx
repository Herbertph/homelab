'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { addMonthsToRef, formatMonthRef } from '@/lib/duedate'

interface MonthSwitcherProps {
  monthRef: string
  onChange: (monthRef: string) => void
}

/** `< Novembro 2026 >` (FR-1, mockup 03). */
export function MonthSwitcher({ monthRef, onChange }: MonthSwitcherProps) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-2xl border border-line bg-surface px-1.5 py-1.5">
      <button
        type="button"
        aria-label="Mês anterior"
        onClick={() => onChange(addMonthsToRef(monthRef, -1))}
        className="flex h-11 w-11 items-center justify-center rounded-xl text-zinc-300 transition-colors hover:bg-surface-2 hover:text-zinc-100"
      >
        <ChevronLeft size={22} aria-hidden />
      </button>

      <p aria-live="polite" className="text-lg font-bold text-zinc-100">
        {formatMonthRef(monthRef)}
      </p>

      <button
        type="button"
        aria-label="Próximo mês"
        onClick={() => onChange(addMonthsToRef(monthRef, 1))}
        className="flex h-11 w-11 items-center justify-center rounded-xl text-zinc-300 transition-colors hover:bg-surface-2 hover:text-zinc-100"
      >
        <ChevronRight size={22} aria-hidden />
      </button>
    </div>
  )
}
