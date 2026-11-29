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
  /** Categories, priorities and recurrence rules read better in caps; people's names do not. */
  uppercase?: boolean
}

export function Chip({
  selected,
  onClick,
  children,
  tone = 'amber',
  disabled,
  uppercase = true,
}: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 py-2 text-[11px] font-bold tracking-wide transition-colors',
        uppercase && 'uppercase',
        selected
          ? selectedTones[tone]
          : 'border-line bg-surface-2 text-zinc-300 hover:border-zinc-600 hover:text-zinc-100',
        disabled && 'opacity-50',
      )}
    >
      {children}
    </button>
  )
}
