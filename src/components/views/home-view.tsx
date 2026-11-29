'use client'

import { ListSkeleton, TaskList } from '@/components/task-list'
import { UrgentBanner } from '@/components/urgent-banner'
import { useTasks } from '@/hooks/useTasks'
import { filterTasks, firstUrgentOpen } from '@/lib/filters'

export function HomeView() {
  const { tasks, loading } = useTasks()
  const now = new Date()
  const todayTasks = filterTasks(tasks, 'hoje', now)
  const urgent = firstUrgentOpen(tasks)

  return (
    <div className="space-y-5 px-4 pt-4">
      <UrgentBanner task={urgent} />

      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold tracking-tight text-zinc-50">Tarefas de hoje</h1>
        <span className="shrink-0 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-bold text-amber-300">
          Pendentes ({todayTasks.length})
        </span>
      </div>

      {loading ? (
        <ListSkeleton />
      ) : (
        <TaskList tasks={todayTasks} emptyMessage="Nada pendente para hoje. Aproveite!" />
      )}
    </div>
  )
}
