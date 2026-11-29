'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { Check, Lightbulb, Save, Trash2, X } from 'lucide-react'
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { Avatar } from '@/components/avatar'
import { Chip } from '@/components/chip'
import { useProfile } from '@/components/profile'
import { useToast } from '@/components/toast'
import { useTasks, type TaskPayload } from '@/hooks/useTasks'
import { cn } from '@/lib/cn'
import { formatDateTimeLabel, fromDateTimeLocalValue, toDateTimeLocalValue } from '@/lib/dates'
import {
  ASSIGNEE_LABELS,
  CATEGORIES,
  CATEGORY_LABELS,
  PRIORITIES,
  PRIORITY_LABELS,
  RECURRENCE_LABELS,
  RECURRENCE_RULES,
  type Assignee,
  type Category,
  type Priority,
  type RecurrenceRule,
  type Task,
} from '@/lib/types'
import { validateTaskInput } from '@/lib/validation'

/** Same followers as the mockup: the two residents first, "Ninguém" last. */
const ASSIGNEE_CHOICES: Assignee[] = ['HERBERT', 'JESSIKA', 'NINGUEM']

function defaultDueInput(): string {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000)
  return `${toDateTimeLocalValue(tomorrow).slice(0, 11)}09:00`
}

interface TaskSheetProps {
  task: Task | null
  onClose: () => void
}

export function TaskSheet({ task, onClose }: TaskSheetProps) {
  const { profile } = useProfile()
  const { createTask, updateTask, deleteTask } = useTasks()
  const { notify } = useToast()

  const [title, setTitle] = useState(task?.title ?? '')
  const [description, setDescription] = useState(task?.description ?? '')
  const [category, setCategory] = useState<Category>(task?.category ?? 'ROTINA')
  const [priority, setPriority] = useState<Priority>(task?.priority ?? 'NORMAL')
  const [assignedTo, setAssignedTo] = useState<Assignee>(task?.assignedTo ?? profile ?? 'NINGUEM')
  const [isRecurring, setIsRecurring] = useState(task?.isRecurring ?? false)
  const [rule, setRule] = useState<RecurrenceRule>(task?.recurrenceRule ?? 'DIARIA')
  const [due, setDue] = useState(
    task?.nextDueDate ? toDateTimeLocalValue(task.nextDueDate) : defaultDueInput(),
  )
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [saving, setSaving] = useState(false)
  const sheetRef = useRef<HTMLDivElement>(null)

  // The sheet owns the viewport while open: no background scroll, Escape closes.
  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [])

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onClose()
      return
    }
    if (event.key !== 'Tab' || !sheetRef.current) return

    const focusable = Array.from(
      sheetRef.current.querySelectorAll<HTMLElement>(
        'button, [href], input, textarea, select, [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((element) => !element.hasAttribute('disabled'))
    if (focusable.length === 0) return

    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  function buildPayload(): TaskPayload {
    return {
      title,
      description: description.trim() ? description : null,
      category,
      priority,
      assignedTo,
      isRecurring,
      recurrenceRule: isRecurring ? rule : null,
      nextDueDate: isRecurring ? (fromDateTimeLocalValue(due)?.toISOString() ?? null) : null,
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const payload = buildPayload()

    const validation = validateTaskInput(payload)
    if (!validation.ok) {
      setErrors(validation.errors)
      return
    }

    setErrors({})
    setSaving(true)
    const result = task ? await updateTask(task.id, payload) : await createTask(payload)
    setSaving(false)

    if (!result.ok) {
      setErrors(result.errors)
      return
    }

    notify(task ? 'Tarefa atualizada.' : 'Tarefa criada.')
    onClose()
  }

  async function handleDelete() {
    if (!task) return
    setSaving(true)
    const result = await deleteTask(task.id)
    setSaving(false)

    if (!result.ok) {
      setErrors(result.errors)
      return
    }

    notify('Tarefa excluída.')
    onClose()
  }

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-[2px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label={task ? 'Editar tarefa' : 'Nova tarefa'}
        onKeyDown={handleKeyDown}
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-3xl border border-line border-b-0 bg-surface px-5 pb-6 shadow-2xl shadow-black/60"
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 32, stiffness: 320 }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sticky top-0 z-10 -mx-5 mb-4 border-b border-line/60 bg-surface/95 px-5 pt-3 pb-3 backdrop-blur">
          <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-zinc-600" aria-hidden />

          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-extrabold text-zinc-100">
              {task ? 'Editar Tarefa' : 'Nova Tarefa'}
            </h2>
            <button
              type="button"
              aria-label="Fechar"
              onClick={onClose}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface-2 text-zinc-400 transition-colors hover:text-zinc-100"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="task-title" className="block text-sm font-medium text-zinc-300">
              Título
            </label>
            <div className="relative">
              <Lightbulb
                size={16}
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-zinc-500"
              />
              <input
                id="task-title"
                name="title"
                autoFocus
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Trocar lâmpada da sala"
                aria-invalid={Boolean(errors.title)}
                className="w-full rounded-xl border border-line bg-surface-2 py-2.5 pr-3 pl-9 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-400/60 focus:ring-2 focus:ring-amber-400/25 focus:outline-none"
              />
            </div>
            {errors.title && (
              <p role="alert" className="text-xs text-red-400">
                {errors.title}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="task-description" className="block text-sm font-medium text-zinc-300">
              Descrição
            </label>
            <textarea
              id="task-description"
              name="description"
              rows={2}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Adicione uma descrição..."
              aria-invalid={Boolean(errors.description)}
              className="w-full resize-none rounded-xl border border-line bg-surface-2 px-3 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-400/60 focus:ring-2 focus:ring-amber-400/25 focus:outline-none"
            />
            {errors.description && (
              <p role="alert" className="text-xs text-red-400">
                {errors.description}
              </p>
            )}
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-zinc-300">Categoria</legend>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((value) => (
                <Chip
                  key={value}
                  selected={category === value}
                  onClick={() => setCategory(value)}
                  tone={value === 'URGENTE' ? 'amber' : 'emerald'}
                >
                  {CATEGORY_LABELS[value]}
                </Chip>
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-zinc-300">Prioridade</legend>
            <div className="flex flex-wrap gap-2">
              {PRIORITIES.map((value) => (
                <Chip
                  key={value}
                  selected={priority === value}
                  onClick={() => setPriority(value)}
                  tone={value === 'BAIXA' ? 'neutral' : 'amber'}
                >
                  {PRIORITY_LABELS[value]}
                </Chip>
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-zinc-300">Atribuído a</legend>
            <div className="flex flex-wrap gap-2">
              {ASSIGNEE_CHOICES.map((value) => (
                <Chip
                  key={value}
                  selected={assignedTo === value}
                  onClick={() => setAssignedTo(value)}
                  tone={value === 'NINGUEM' ? 'neutral' : 'amber'}
                  uppercase={false}
                >
                  {value === 'NINGUEM' ? (
                    <span
                      aria-hidden
                      className="flex h-4 w-4 items-center justify-center rounded-full bg-zinc-600 text-[10px] font-bold text-zinc-100"
                    >
                      –
                    </span>
                  ) : (
                    <Avatar profile={value} className="h-4 w-4 text-[9px]" />
                  )}
                  {ASSIGNEE_LABELS[value]}
                </Chip>
              ))}
            </div>
          </fieldset>

          <div className="flex items-center justify-between">
            <span id="recurrence-label" className="text-sm font-medium text-zinc-300">
              Recorrência
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={isRecurring}
              aria-labelledby="recurrence-label"
              onClick={() => setIsRecurring((current) => !current)}
              className={cn(
                'relative h-7 w-12 rounded-full border transition-colors',
                isRecurring ? 'border-amber-400/60 bg-amber-400/80' : 'border-line bg-surface-2',
              )}
            >
              <span
                className={cn(
                  'absolute top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-zinc-100 transition-all',
                  isRecurring ? 'left-6' : 'left-1',
                )}
              />
            </button>
          </div>

          {isRecurring && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {RECURRENCE_RULES.map((value) => (
                  <Chip
                    key={value}
                    selected={rule === value}
                    onClick={() => setRule(value)}
                    tone="amber"
                  >
                    {RECURRENCE_LABELS[value]}
                  </Chip>
                ))}
              </div>
              <div className="space-y-1.5">
                <label htmlFor="task-due" className="block text-sm font-medium text-zinc-300">
                  Próxima execução
                </label>
                <input
                  id="task-due"
                  type="datetime-local"
                  value={due}
                  onChange={(event) => setDue(event.target.value)}
                  aria-invalid={Boolean(errors.nextDueDate)}
                  className="w-full rounded-xl border border-line bg-surface-2 px-3 py-2.5 text-sm text-zinc-100 focus:border-amber-400/60 focus:ring-2 focus:ring-amber-400/25 focus:outline-none"
                />
                {errors.nextDueDate && (
                  <p role="alert" className="text-xs text-red-400">
                    {errors.nextDueDate}
                  </p>
                )}
                {task?.nextDueDate && (
                  <p className="text-xs text-zinc-500">
                    Agora: {formatDateTimeLabel(task.nextDueDate)}
                  </p>
                )}
              </div>
            </div>
          )}

          {errors.form && (
            <p role="alert" className="rounded-xl border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs text-red-200">
              {errors.form}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 text-[15px] font-extrabold text-zinc-950 transition-colors hover:bg-amber-300 disabled:opacity-60"
          >
            {task ? <Check size={18} /> : <Save size={18} />}
            {saving ? 'Salvando...' : 'Salvar'}
          </button>

          {task && (
            <div className="pt-1">
              {confirmingDelete ? (
                <div className="space-y-2 rounded-xl border border-red-500/40 bg-red-950/30 p-3">
                  <p className="text-sm text-red-200">
                    Excluir esta tarefa? Essa ação não pode ser desfeita.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleDelete}
                      disabled={saving}
                      className="min-h-11 flex-1 rounded-lg bg-red-500 px-3 text-sm font-bold text-white disabled:opacity-60"
                    >
                      Excluir
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(false)}
                      className="min-h-11 flex-1 rounded-lg border border-line px-3 text-sm font-semibold text-zinc-300"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(true)}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-red-500/30 px-4 text-sm font-semibold text-red-300 transition-colors hover:bg-red-500/10"
                >
                  <Trash2 size={16} />
                  Excluir tarefa
                </button>
              )}
            </div>
          )}
        </form>
      </motion.div>
    </motion.div>
  )
}

interface TaskSheetProviderProps {
  children: React.ReactNode
}

const noop = () => {}

export function TaskSheetProvider({ children }: TaskSheetProviderProps) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Task | null>(null)
  const [session, setSession] = useState(0)

  return (
    <TaskSheetContext.Provider
      value={{
        openNew: () => {
          setEditing(null)
          setSession((current) => current + 1)
          setOpen(true)
        },
        openEdit: (task: Task) => {
          setEditing(task)
          setSession((current) => current + 1)
          setOpen(true)
        },
      }}
    >
      {children}
      <AnimatePresence>
        {open && (
          <TaskSheet
            key={session}
            task={editing}
            onClose={() => {
              setOpen(false)
              setEditing(null)
            }}
          />
        )}
      </AnimatePresence>
    </TaskSheetContext.Provider>
  )
}

interface TaskSheetContextValue {
  openNew: () => void
  openEdit: (task: Task) => void
}

const TaskSheetContext = createContext<TaskSheetContextValue>({ openNew: noop, openEdit: noop })

export function useTaskSheet(): TaskSheetContextValue {
  return useContext(TaskSheetContext)
}
