'use client'

import { useState } from 'react'
import { ListSkeleton, TaskList } from '@/components/task-list'
import { useTasks } from '@/hooks/useTasks'
import { cn } from '@/lib/cn'
import { filterTasks } from '@/lib/filters'
import type { TaskView } from '@/lib/types'

const FILTERS: Array<{ value: TaskView; label: string }> = [
  { value: 'hoje', label: 'Hoje' },
  { value: 'urgentes', label: 'Urgentes' },
  { value: 'rotinas', label: 'Rotinas' },
  { value: 'historico', label: 'Histórico' },
]

const EMPTY_MESSAGES: Record<TaskView, string> = {
  hoje: 'Nada pendente para hoje. Aproveite!',
  urgentes: 'Nenhuma tarefa urgente. Tudo sob controle.',
  rotinas: 'Nenhuma rotina por aqui ainda. Toque em + para criar.',
  historico: 'Nada concluído ainda.',
}

const CAPTIONS: Record<TaskView, string> = {
  hoje: 'Hoje',
  urgentes: 'Urgentes',
  rotinas: 'Recorrentes',
  historico: 'Concluídas',
}

export function RoutinesView() {
  const { tasks, loading } = useTasks()
  const [view, setView] = useState<TaskView>('rotinas')
  const list = filterTasks(tasks, view, new Date())

  return (
    <div className="space-y-4 px-4 pt-3">
      <h1 className="text-3xl font-black tracking-tight text-zinc-50">Rotinas</h1>

      <div role="tablist" aria-label="Filtros de rotinas" className="flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((filter) => {
          const active = view === filter.value
          return (
            <button
              key={filter.value}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setView(filter.value)}
              className={cn(
                'shrink-0 rounded-xl border px-4 py-2 text-sm font-semibold transition-colors',
                active
                  ? 'border-zinc-600 bg-surface-2 text-zinc-50'
                  : 'border-line bg-surface/60 text-zinc-400 hover:text-zinc-200',
              )}
            >
              {filter.label}
            </button>
          )
        })}
      </div>

      <p className="text-xs font-semibold tracking-widest text-zinc-500 uppercase">
        {CAPTIONS[view]} · {list.length} {list.length === 1 ? 'tarefa' : 'tarefas'}
      </p>

      <div role="tabpanel" aria-label={CAPTIONS[view]}>
        {loading ? (
          <ListSkeleton />
        ) : (
          <TaskList tasks={list} emptyMessage={EMPTY_MESSAGES[view]} />
        )}
      </div>
    </div>
  )
}
