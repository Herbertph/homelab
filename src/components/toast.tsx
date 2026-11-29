'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'

export interface ToastAction {
  label: string
  onClick: () => void
}

interface ToastContextValue {
  notify: (message: string, action?: ToastAction) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

interface ToastItem {
  id: number
  message: string
  action?: ToastAction
}

const TOAST_MS = 2800
/** Action toasts (Undo) stay longer so a mistaken tap can be reverted. */
const ACTION_TOAST_MS = 6000

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const nextId = useRef(0)

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const notify = useCallback(
    (message: string, action?: ToastAction) => {
      const id = nextId.current++
      setToasts((current) => [...current, { id, message, action }])
      window.setTimeout(() => dismiss(id), action ? ACTION_TOAST_MS : TOAST_MS)
    },
    [dismiss],
  )

  const value = useMemo(() => ({ notify }), [notify])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-40 z-[60] flex flex-col items-center gap-2 px-4"
      >
        <AnimatePresence initial={false}>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              className="pointer-events-auto flex max-w-sm items-center gap-3 rounded-full border border-emerald-500/30 bg-surface-2 py-2 pr-2 pl-4 text-sm font-medium text-emerald-200 shadow-lg shadow-black/40"
            >
              <span>{toast.message}</span>
              {toast.action && (
                <button
                  type="button"
                  onClick={() => {
                    dismiss(toast.id)
                    toast.action?.onClick()
                  }}
                  className="min-h-9 rounded-full bg-emerald-500/15 px-3.5 text-xs font-bold text-emerald-100 transition-colors hover:bg-emerald-500/25"
                >
                  {toast.action.label}
                </button>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used inside ToastProvider')
  return context
}
