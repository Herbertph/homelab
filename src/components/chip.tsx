'use client'

import { cn } from '@/lib/cn'

type Tone = 'amber' | 'emerald' | 'violet' | 'neutral'

const selectedTones: Record<Tone, string> = {
  amber: 'border-amber-400/70 bg-amber-400/15 text-amber-300',
  emerald: 'border-emerald-400/70 bg-emerald-400/15 text-emerald-300',
  violet: 'border-violet-400/70 bg-violet-400/20 text-violet-200',
  neutral: 'border-zinc-400/70 bg-zinc-400/15 text-zinc-100',
}

interface ChipProps {
  selected: boolean
  onClick: () => void
  children: React.ReactNode
  tone?: Tone
  disabled?: boolean
}

export function Chip({ selected, onClick, children, tone = 'amber', disabled }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'rounded-full border px-3 py-1.5 text-xs font-bold tracking-wide uppercase transition-colors',
        selected
          ? selectedTones[tone]
          : 'border-line bg-surface-2 text-zinc-300 hover:border-zinc-600',
        disabled && 'opacity-50',
      )}
    >
      {children}
    </button>
  )
}
