'use client'

import { motion } from 'framer-motion'
import { CheckCircle2, Hand, RefreshCw, UserRound } from 'lucide-react'
import { useState } from 'react'
import { Avatar } from '@/components/avatar'
import { useProfile } from '@/components/profile'
import { useTaskSheet } from '@/components/task-sheet'
import { useToast } from '@/components/toast'
import { useTasks } from '@/hooks/useTasks'
import { cn } from '@/lib/cn'
import { formatDateTimeLabel } from '@/lib/dates'
import {
  ASSIGNEE_LABELS,
  CATEGORY_LABELS,
  PROFILE_LABELS,
  STATUS_LABELS,
  type Task,
} from '@/lib/types'

const statusTone: Record<Task['status'], string> = {
  PENDENTE: 'border-amber-400/40 bg-amber-400/10 text-amber-300',
  EM_ANDAMENTO: 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300',
  CONCLUIDA: 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300',
}

export function TaskCard({ task }: { task: Task }) {
  const { profile } = useProfile()
  const { claimTask, completeTask } = useTasks()
  const { notify } = useToast()
  const { openEdit } = useTaskSheet()
  const [busy, setBusy] = useState(false)

  const completed = task.status === 'CONCLUIDA'
  const urgent = task.priority === 'URGENTE' || task.category === 'URGENTE'

  async function handleClaim() {
    if (!profile) return
    setBusy(true)
    const result = await claimTask(task.id, profile)
    setBusy(false)
    notify(
      result.ok
        ? `Tarefa atribuída a ${PROFILE_LABELS[profile]}.`
        : (result.errors.form ?? 'Não foi possível pegar a tarefa.'),
    )
  }

  async function handleComplete() {
    if (!profile) return
    setBusy(true)
    const result = await completeTask(task.id, profile)
    setBusy(false)
    if (!result.ok) {
      notify(result.errors.form ?? 'Não foi possível concluir a tarefa.')
      return
    }
    notify(
      result.data.next?.nextDueDate
        ? `Concluída! Próxima: ${formatDateTimeLabel(result.data.next.nextDueDate)}`
        : 'Tarefa concluída.',
    )
  }

  if (completed) {
    return (
      <motion.article
        layout
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97 }}
        className="rounded-2xl border border-line bg-surface p-4"
      >
        <div className="flex items-start gap-3">
          <CheckCircle2 size={22} className="mt-0.5 shrink-0 text-emerald-400" aria-hidden />
          <div className="min-w-0 space-y-1">
            <h3 className="text-base font-bold leading-snug text-zinc-100">{task.title}</h3>
            <p className="text-sm font-medium text-emerald-300">
              Concluída por {task.completedBy ? PROFILE_LABELS[task.completedBy] : 'alguém'}
            </p>
            {task.completedAt && (
              <p className="text-xs text-zinc-400">{formatDateTimeLabel(task.completedAt)}</p>
            )}
          </div>
        </div>
      </motion.article>
    )
  }

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      className={cn(
        'rounded-2xl border bg-surface p-4',
        urgent ? 'border-red-500/40' : 'border-line',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          <button
            type="button"
            onClick={() => openEdit(task)}
            className="block w-full text-left text-base font-bold leading-snug text-zinc-100"
          >
            {task.title}
          </button>

          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                'rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase',
                statusTone[task.status],
              )}
            >
              {STATUS_LABELS[task.status]}
            </span>
            <span className="rounded-full border border-line bg-surface-2 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-zinc-400 uppercase">
              {CATEGORY_LABELS[task.category]}
            </span>
            {task.priority === 'URGENTE' && (
              <span className="rounded-full border border-red-500/50 bg-red-500/15 px-2 py-0.5 text-[10px] font-bold tracking-wide text-red-300 uppercase">
                Urgente
              </span>
            )}
          </div>

          {task.assignedTo !== 'NINGUEM' && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold text-zinc-200">
              <Avatar profile={task.assignedTo} className="h-4 w-4 text-[9px]" />
              {ASSIGNEE_LABELS[task.assignedTo]}
            </span>
          )}

          {task.isRecurring && task.nextDueDate && (
            <p className="flex items-center gap-1.5 text-xs text-zinc-400">
              <RefreshCw size={13} aria-hidden />
              Próxima: {formatDateTimeLabel(task.nextDueDate)}
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-col gap-2">
          <button
            type="button"
            onClick={handleClaim}
            disabled={busy || !profile}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-line bg-surface-2 px-2.5 py-2 text-xs font-semibold text-zinc-200 hover:border-zinc-600 disabled:opacity-50"
          >
            <Hand size={15} aria-hidden />
            Peguei
          </button>
          <button
            type="button"
            onClick={handleComplete}
            disabled={busy || !profile}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-400/10 px-2.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-400/20 disabled:opacity-50"
          >
            <CheckCircle2 size={15} aria-hidden />
            Concluir
          </button>
        </div>
      </div>
    </motion.article>
  )
}

export function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-surface/50 px-4 py-10 text-center">
      <UserRound size={22} className="mx-auto text-zinc-600" aria-hidden />
      <p className="mt-3 text-sm text-zinc-400">{message}</p>
    </div>
  )
}
