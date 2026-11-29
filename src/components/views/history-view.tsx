'use client'

import { ListSkeleton, TaskList } from '@/components/task-list'
import { useTasks } from '@/hooks/useTasks'
import { filterTasks } from '@/lib/filters'

export function HistoryView() {
  const { tasks, loading } = useTasks()
  const completed = filterTasks(tasks, 'historico', new Date())

  return (
    <div className="space-y-4 px-4 pt-4">
      <h1 className="text-3xl font-black tracking-tight text-zinc-50">Histórico</h1>

      <p className="text-[11px] font-semibold tracking-[0.14em] text-zinc-500 uppercase">
        Concluídas · {completed.length} {completed.length === 1 ? 'tarefa' : 'tarefas'}
      </p>

      {loading ? (
        <ListSkeleton />
      ) : (
        <TaskList tasks={completed} emptyMessage="Nada concluído ainda." />
      )}
    </div>
  )
}
