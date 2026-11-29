'use client'

import { MotionConfig } from 'framer-motion'
import { Plus } from 'lucide-react'
import { BottomNav } from '@/components/bottom-nav'
import { Header } from '@/components/header'
import { ProfileGate } from '@/components/profile-gate'
import { ProfileProvider } from '@/components/profile'
import { TaskSheetProvider, useTaskSheet } from '@/components/task-sheet'
import { ToastProvider } from '@/components/toast'
import { TasksProvider } from '@/hooks/useTasks'

function NewTaskButton() {
  const { openNew } = useTaskSheet()

  return (
    <button
      type="button"
      aria-label="Nova tarefa"
      onClick={openNew}
      className="fixed right-5 bottom-24 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-violet-500 text-white shadow-lg shadow-violet-500/30 transition-colors hover:bg-violet-400 md:right-[calc(50%-13rem)]"
    >
      <Plus size={26} strokeWidth={2.5} aria-hidden />
    </button>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <ProfileProvider>
      <TasksProvider>
        <ToastProvider>
          <TaskSheetProvider>
            <MotionConfig reducedMotion="user">
              <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col md:border-x md:border-line/50">
                <Header />
                <main className="flex-1 pb-32">{children}</main>
              </div>
              <NewTaskButton />
              <BottomNav />
              <ProfileGate />
            </MotionConfig>
          </TaskSheetProvider>
        </ToastProvider>
      </TasksProvider>
    </ProfileProvider>
  )
}
