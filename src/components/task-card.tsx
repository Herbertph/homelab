'use client'

import { motion } from 'framer-motion'
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  Clock,
  Hand,
  RefreshCw,
  ShoppingCart,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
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
  RECURRENCE_LABELS,
  STATUS_LABELS,
  type Category,
  type Task,
} from '@/lib/types'

const categoryIcons: Record<Category, LucideIcon> = {
  ROTINA: RefreshCw,
  URGENTE: AlertTriangle,
  MANUTENCAO: Wrench,
  COMPRAS: ShoppingCart,
  OUTROS: Box,
}

const categoryTones: Record<Category, string> = {
  ROTINA: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  URGENTE: 'border-red-500/40 bg-red-500/10 text-red-300',
  MANUTENCAO: 'border-violet-500/30 bg-violet-500/10 text-violet-300',
  COMPRAS: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  OUTROS: 'border-zinc-600/50 bg-zinc-500/10 text-zinc-300',
}

const statusTones: Record<Task['status'], string> = {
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
  const CategoryIcon = categoryIcons[task.category]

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
        className="rounded-2xl border border-line bg-surface p-3.5"
      >
        <div className="flex items-start gap-3">
          <span
            aria-hidden
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
          >
            <CheckCircle2 size={20} />
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <h3 className="text-[15px] font-bold leading-snug break-words text-zinc-100">
              {task.title}
            </h3>
            <p className="text-[13px] font-semibold text-emerald-300">
              Concluída por {task.completedBy ? PROFILE_LABELS[task.completedBy] : 'alguém'}
            </p>
            {task.completedAt && (
              <p className="flex items-center gap-1 text-xs text-zinc-400">
                <Clock size={12} aria-hidden />
                {formatDateTimeLabel(task.completedAt)}
              </p>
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
        'rounded-2xl border bg-surface p-3.5',
        urgent ? 'border-red-500/40' : 'border-line',
      )}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border',
            categoryTones[task.category],
          )}
        >
          <CategoryIcon size={19} />
        </span>

        <div className="min-w-0 flex-1 space-y-2">
          <button
            type="button"
            onClick={() => openEdit(task)}
            className="block w-full text-left text-[15px] font-bold leading-snug break-words text-zinc-50 hover:text-white"
          >
            {task.title}
          </button>

          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase',
                statusTones[task.status],
              )}
            >
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />
              {STATUS_LABELS[task.status]}
            </span>
            <span
              className={cn(
                'rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase',
                task.category === 'URGENTE'
                  ? 'border-red-500/50 bg-red-500/15 text-red-300'
                  : 'border-line bg-surface-2 text-zinc-400',
              )}
            >
              {CATEGORY_LABELS[task.category]}
            </span>
            {task.priority === 'URGENTE' && task.category !== 'URGENTE' && (
              <span className="rounded-full border border-red-500/50 bg-red-500/15 px-2 py-0.5 text-[10px] font-bold tracking-wide text-red-300 uppercase">
                Urgente
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {task.assignedTo !== 'NINGUEM' && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 py-0.5 pr-2.5 pl-0.5 text-xs font-semibold text-zinc-200">
                <Avatar profile={task.assignedTo} className="h-5 w-5 text-[10px]" />
                {ASSIGNEE_LABELS[task.assignedTo]}
              </span>
            )}

            {task.isRecurring && task.nextDueDate && (
              <span className="inline-flex items-center gap-1 text-xs text-zinc-400">
                <Clock size={13} aria-hidden />
                {task.recurrenceRule && (
                  <span className="font-medium text-zinc-500">
                    {RECURRENCE_LABELS[task.recurrenceRule]} ·
                  </span>
                )}
                Próxima: {formatDateTimeLabel(task.nextDueDate)}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={handleClaim}
          disabled={busy || !profile}
          aria-busy={busy || undefined}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface-2 px-3.5 text-[13px] font-semibold text-zinc-200 transition-colors hover:border-zinc-600 hover:text-zinc-50 disabled:opacity-50"
        >
          <Hand size={16} aria-hidden />
          Peguei
        </button>
        <button
          type="button"
          onClick={handleComplete}
          disabled={busy || !profile}
          aria-busy={busy || undefined}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-3.5 text-[13px] font-semibold text-emerald-200 transition-colors hover:bg-emerald-400/20 disabled:opacity-50"
        >
          <CheckCircle2 size={16} aria-hidden />
          Concluir
        </button>
      </div>
    </motion.article>
  )
}

export function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-surface/50 px-4 py-12 text-center">
      <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface-2 text-zinc-500">
        <CheckCircle2 size={18} aria-hidden />
      </span>
      <p className="mt-3 text-sm leading-relaxed text-zinc-400">{message}</p>
    </div>
  )
}
