'use client'

import { MotionConfig } from 'framer-motion'
import { Plus } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { BillSheetProvider, useBillSheet } from '@/components/bills/bill-sheet'
import { BottomNav } from '@/components/bottom-nav'
import { Header } from '@/components/header'
import { ProfileGate } from '@/components/profile-gate'
import { ProfileProvider } from '@/components/profile'
import { TaskSheetProvider, useTaskSheet } from '@/components/task-sheet'
import { ToastProvider } from '@/components/toast'
import { BillsProvider } from '@/hooks/useBills'
import { TasksProvider } from '@/hooks/useTasks'
import { cn } from '@/lib/cn'

/** One FAB for the whole app: tasks on every tab, bills on the Contas tab. */
function NewItemButton() {
  const pathname = usePathname()
  const taskSheet = useTaskSheet()
  const billSheet = useBillSheet()
  const onBills = pathname === '/contas'
  const onChat = pathname === '/casal'

  // The chat owns the bottom area with its input bar; the FAB would cover it.
  if (onChat) return null

  return (
    <button
      type="button"
      aria-label={onBills ? 'Nova conta' : 'Nova tarefa'}
      onClick={onBills ? billSheet.openNew : taskSheet.openNew}
      className={cn(
        'fixed right-5 bottom-24 z-30 flex h-14 w-14 items-center justify-center rounded-full text-white shadow-lg transition-colors md:right-[calc(50%-13rem)]',
        onBills
          ? 'bg-emerald-500 shadow-emerald-500/30 hover:bg-emerald-400'
          : 'bg-violet-500 shadow-violet-500/30 hover:bg-violet-400',
      )}
    >
      <Plus size={26} strokeWidth={2.5} aria-hidden />
    </button>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <ProfileProvider>
      <TasksProvider>
        <BillsProvider>
          <ToastProvider>
            <TaskSheetProvider>
              <BillSheetProvider>
                <MotionConfig reducedMotion="user">
                  <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col md:border-x md:border-line/50">
                    <Header />
                    <main className="flex-1 pb-32">{children}</main>
                  </div>
                  <NewItemButton />
                  <BottomNav />
                  <ProfileGate />
                </MotionConfig>
              </BillSheetProvider>
            </TaskSheetProvider>
          </ToastProvider>
        </BillsProvider>
      </TasksProvider>
    </ProfileProvider>
  )
}
