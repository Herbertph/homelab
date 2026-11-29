'use client'

import { PROFILE_LABELS, type Profile } from '@/lib/types'
import { cn } from '@/lib/cn'

const colors: Record<Profile, string> = {
  HERBERT: 'bg-blue-600',
  JESSIKA: 'bg-violet-500',
}

export function Avatar({ profile, className }: { profile: Profile; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold text-white',
        colors[profile],
        className,
      )}
    >
      {PROFILE_LABELS[profile].charAt(0)}
    </span>
  )
}
