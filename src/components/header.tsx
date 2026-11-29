'use client'

import { Fragment } from 'react'
import Link from 'next/link'
import { Avatar } from '@/components/avatar'
import { useProfile } from '@/components/profile'
import { cn } from '@/lib/cn'
import { PROFILE_LABELS, PROFILES } from '@/lib/types'

export function Header() {
  const { profile, setProfile } = useProfile()

  return (
    <header className="sticky top-0 z-20 border-b border-line/70 bg-ink/90 backdrop-blur">
      <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-3">
        <Link href="/inicio" className="text-2xl font-black tracking-tight text-zinc-50">
          HomeOps
        </Link>

        <div
          role="group"
          aria-label="Trocar perfil"
          className="flex shrink-0 items-center rounded-full border border-line bg-surface p-1"
        >
          {PROFILES.map((value, index) => {
            const active = profile === value
            return (
              <Fragment key={value}>
                {index > 0 && <span aria-hidden className="mx-0.5 h-5 w-px bg-line" />}
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => setProfile(value)}
                  className={cn(
                    'flex items-center gap-1.5 rounded-full px-2 py-1.5 text-xs font-semibold transition-colors',
                    active
                      ? 'bg-surface-2 text-zinc-50 ring-1 ring-zinc-600'
                      : 'text-zinc-400 hover:text-zinc-200',
                  )}
                >
                  <Avatar profile={value} className="h-5 w-5 text-[10px]" />
                  {PROFILE_LABELS[value]}
                </button>
              </Fragment>
            )
          })}
        </div>
      </div>
    </header>
  )
}
