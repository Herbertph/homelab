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

  /** Tablist keyboard support: arrows move between filters, Home/End jump to the ends. */
  function handleTabKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End']
    if (!keys.includes(event.key)) return
    event.preventDefault()

    const last = FILTERS.length - 1
    const nextIndex =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? last
          : (index + (event.key === 'ArrowRight' ? 1 : -1) + FILTERS.length) % FILTERS.length

    setView(FILTERS[nextIndex].value)
    const tabs = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
    tabs?.[nextIndex]?.focus()
  }

  return (
    <div className="space-y-4 px-4 pt-4">
      <h1 className="text-3xl font-black tracking-tight text-zinc-50">Rotinas</h1>

      <div
        role="tablist"
        aria-label="Filtros de rotinas"
        className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1"
      >
        {FILTERS.map((filter, index) => {
          const active = view === filter.value
          return (
            <button
              key={filter.value}
              role="tab"
              type="button"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              onClick={() => setView(filter.value)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
              className={cn(
                'min-h-10 shrink-0 rounded-xl border px-4 text-sm font-semibold transition-colors',
                active
                  ? 'border-zinc-500 bg-surface-2 text-zinc-50'
                  : 'border-line bg-surface/60 text-zinc-400 hover:text-zinc-200',
              )}
            >
              {filter.label}
            </button>
          )
        })}
      </div>

      <p className="text-[11px] font-semibold tracking-[0.14em] text-zinc-500 uppercase">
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
