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
      className="animate-urgent-pulse flex items-start gap-3 rounded-2xl border border-red-500/70 bg-red-950/50 p-4"
    >
      <span className="relative mt-1 flex h-3 w-3 shrink-0" aria-hidden>
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-70" />
        <span className="relative inline-flex h-3 w-3 rounded-full bg-red-500" />
      </span>
      <AlertTriangle size={20} className="mt-0.5 shrink-0 text-amber-400" aria-hidden />
      <p className="flex-1 text-base font-semibold leading-snug text-red-100">
        <span className="font-extrabold text-red-300">URGENTE:</span> {task.title}
      </p>
      <button
        type="button"
        aria-label="Dispensar alerta"
        onClick={() => setDismissed(true)}
        className="-mt-1 rounded-full p-1.5 text-red-200/80 hover:text-red-100"
      >
        <X size={18} />
      </button>
    </div>
  )
}
