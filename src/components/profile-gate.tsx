'use client'

import { useEffect } from 'react'
import { Avatar } from '@/components/avatar'
import { useProfile } from '@/components/profile'
import { useFocusTrap } from '@/hooks/useFocusTrap'
import { PROFILE_LABELS, PROFILES } from '@/lib/types'

/** First-use profile picker (FR-1, AC-1): no password, stored in localStorage. */
export function ProfileGate() {
  const { profile, ready, setProfile } = useProfile()
  const open = ready && !profile
  const dialogRef = useFocusTrap<HTMLDivElement>(open)

  // The picker has no trigger of its own: once it closes, hand focus to the active profile.
  useEffect(() => {
    if (!open) return
    return () => {
      document
        .querySelector<HTMLElement>('[aria-label="Trocar perfil"] [aria-pressed="true"]')
        ?.focus()
    }
  }, [open])

  if (!open) return null

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-question"
      className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-ink/97 px-6 backdrop-blur"
    >
      <div className="w-full max-w-sm">
        <p className="text-center text-3xl font-black tracking-tight text-zinc-50">HomeOps</p>
        <h2 id="profile-question" className="mt-8 text-center text-xl font-extrabold text-zinc-100">
          Quem está usando este dispositivo?
        </h2>
        <p className="mt-2 text-center text-sm text-zinc-400">
          Escolha seu perfil para começar. Dá para trocar a qualquer momento no topo.
        </p>

        <div className="mt-8 grid gap-3">
          {PROFILES.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setProfile(value)}
              className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-4 text-left transition hover:border-amber-400/60 hover:bg-surface-2"
            >
              <Avatar profile={value} className="h-10 w-10 text-base" />
              <span className="text-lg font-bold text-zinc-100">{PROFILE_LABELS[value]}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
