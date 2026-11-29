// Pure task input validation, shared by the API and the sheet (AC-3, AC-4).

import {
  isAssignee,
  isCategory,
  isPriority,
  isRecurrenceRule,
  type Assignee,
  type Category,
  type Priority,
  type RecurrenceRule,
} from './types'

export const TITLE_MAX_LENGTH = 120
export const DESCRIPTION_MAX_LENGTH = 500

export interface ValidTaskData {
  title: string
  description: string | null
  category: Category
  priority: Priority
  assignedTo: Assignee
  isRecurring: boolean
  recurrenceRule: RecurrenceRule | null
  nextDueDate: Date | null
}

export type TaskInputResult =
  | { ok: true; data: ValidTaskData }
  | { ok: false; errors: Record<string, string> }

export function validateTaskInput(input: unknown): TaskInputResult {
  const errors: Record<string, string> = {}
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>

  const title = typeof raw.title === 'string' ? raw.title.trim() : ''
  if (!title) {
    errors.title = 'Informe um título.'
  } else if (title.length > TITLE_MAX_LENGTH) {
    errors.title = `O título deve ter no máximo ${TITLE_MAX_LENGTH} caracteres.`
  }

  let description: string | null = null
  if (raw.description !== undefined && raw.description !== null && raw.description !== '') {
    if (typeof raw.description !== 'string') {
      errors.description = 'Descrição inválida.'
    } else {
      const trimmed = raw.description.trim()
      if (trimmed.length > DESCRIPTION_MAX_LENGTH) {
        errors.description = `A descrição deve ter no máximo ${DESCRIPTION_MAX_LENGTH} caracteres.`
      }
      description = trimmed || null
    }
  }

  const category = raw.category ?? 'OUTROS'
  if (!isCategory(category)) errors.category = 'Escolha uma categoria válida.'

  const priority = raw.priority ?? 'NORMAL'
  if (!isPriority(priority)) errors.priority = 'Escolha uma prioridade válida.'

  const assignedTo = raw.assignedTo ?? 'NINGUEM'
  if (!isAssignee(assignedTo)) errors.assignedTo = 'Escolha um responsável válido.'

  const isRecurring = raw.isRecurring === true
  let recurrenceRule: RecurrenceRule | null = null
  let nextDueDate: Date | null = null

  if (isRecurring) {
    if (!isRecurrenceRule(raw.recurrenceRule)) {
      errors.recurrenceRule = 'Escolha a recorrência.'
    } else {
      recurrenceRule = raw.recurrenceRule
    }

    const due = raw.nextDueDate === undefined || raw.nextDueDate === null || raw.nextDueDate === ''
      ? null
      : new Date(raw.nextDueDate as string | Date)
    if (!due || Number.isNaN(due.getTime())) {
      errors.nextDueDate = 'Informe a data e hora da próxima execução.'
    } else {
      nextDueDate = due
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  return {
    ok: true,
    data: {
      title,
      description,
      category: category as Category,
      priority: priority as Priority,
      assignedTo: assignedTo as Assignee,
      isRecurring,
      recurrenceRule,
      nextDueDate,
    },
  }
}
