'use client'

import { AlertTriangle, X } from 'lucide-react'
import { useState } from 'react'
import type { Task } from '@/lib/types'

interface UrgentBannerProps {
  task?: Task
}

/**
 * Pulsing red banner for open urgent tasks (FR-3). The dismiss is local state,
 * so it comes back on the next load while urgent tasks remain open.
 */
export function UrgentBanner({ task }: UrgentBannerProps) {
  const [dismissed, setDismissed] = useState(false)

  if (!task || dismissed) return null

  return (
    <div
      role="status"
      className="animate-urgent-pulse flex items-start gap-3 rounded-2xl border border-red-500/70 bg-gradient-to-b from-red-950/80 to-red-900/30 p-4 shadow-[0_0_28px_-8px_rgb(239_68_68/0.7)]"
    >
      <span
        aria-hidden
        className="relative mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-500/15 text-amber-400 ring-1 ring-red-500/40"
      >
        <span className="absolute inset-0 rounded-full bg-red-500/25 motion-safe:animate-ping" />
        <AlertTriangle size={18} className="relative" />
      </span>
      <p className="min-w-0 flex-1 text-[15px] font-semibold leading-snug break-words text-red-100">
        <span className="font-black tracking-wide text-red-400">URGENTE:</span> {task.title}
      </p>
      <button
        type="button"
        aria-label="Dispensar alerta"
        onClick={() => setDismissed(true)}
        className="-mt-1 -mr-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-red-200/80 transition-colors hover:bg-red-500/15 hover:text-red-100"
      >
        <X size={18} />
      </button>
    </div>
  )
}
