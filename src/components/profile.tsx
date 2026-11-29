'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { isProfile, PROFILE_LABELS, type Profile } from '@/lib/types'

export const PROFILE_STORAGE_KEY = 'homeops.profile'

interface ProfileContextValue {
  /** Active profile, or null while the picker has not been answered. */
  profile: Profile | null
  /** True once localStorage has been read (avoids flashing the picker). */
  ready: boolean
  setProfile: (profile: Profile) => void
}

const ProfileContext = createContext<ProfileContextValue | null>(null)

export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfileState] = useState<Profile | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const stored = window.localStorage.getItem(PROFILE_STORAGE_KEY)
    setProfileState(isProfile(stored) ? stored : null)
    setReady(true)
  }, [])

  const setProfile = useCallback((next: Profile) => {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, next)
    setProfileState(next)
  }, [])

  const value = useMemo(() => ({ profile, ready, setProfile }), [profile, ready, setProfile])

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>
}

export function useProfile(): ProfileContextValue {
  const context = useContext(ProfileContext)
  if (!context) throw new Error('useProfile must be used inside ProfileProvider')
  return context
}

/** Label of the active profile, used by history and toasts. */
export function activeProfileLabel(profile: Profile | null): string {
  return profile ? PROFILE_LABELS[profile] : ''
}
