// Pure input validation shared by the API and the sheets (tasks: AC-3/AC-4, bills: AC-6).

import { AMOUNT_MAX, parseAmount } from './currency'
import { currentMonthRef, isMonthRef } from './duedate'
import {
  isAssignee,
  isBillCategory,
  isCategory,
  isPriority,
  isRecurrenceRule,
  type Assignee,
  type BillCategory,
  type Category,
  type Priority,
  type RecurrenceRule,
} from './types'

export const TITLE_MAX_LENGTH = 120
export const DESCRIPTION_MAX_LENGTH = 500
export const NOTES_MAX_LENGTH = 500
export const DUE_DAY_MIN = 1
export const DUE_DAY_MAX = 31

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

export interface ValidBillData {
  title: string
  amount: number
  category: BillCategory
  monthRef: string
  dueDay: number
  isFixed: boolean
  notes: string | null
}

export type BillInputResult =
  | { ok: true; data: ValidBillData }
  | { ok: false; errors: Record<string, string> }

function toInteger(value: unknown): number | null {
  if (typeof value === 'number') return Number.isInteger(value) ? value : null
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) return Number(value.trim())
  return null
}

export function validateBillInput(input: unknown): BillInputResult {
  const errors: Record<string, string> = {}
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>

  const title = typeof raw.title === 'string' ? raw.title.trim() : ''
  if (!title) {
    errors.title = 'Informe um título.'
  } else if (title.length > TITLE_MAX_LENGTH) {
    errors.title = `O título deve ter no máximo ${TITLE_MAX_LENGTH} caracteres.`
  }

  let amount = 0
  if (raw.amount === undefined || raw.amount === null || raw.amount === '') {
    errors.amount = 'Informe um valor válido.'
  } else {
    const parsed = parseAmount(raw.amount)
    if (parsed === null) {
      errors.amount = 'Informe um valor válido.'
    } else if (parsed <= 0) {
      errors.amount = 'O valor deve ser maior que zero.'
    } else if (parsed > AMOUNT_MAX) {
      errors.amount = 'O valor máximo é R$ 999.999,99.'
    } else {
      amount = parsed
    }
  }

  const category = raw.category ?? 'OUTROS'
  if (!isBillCategory(category)) errors.category = 'Escolha uma categoria válida.'

  const monthRef = raw.monthRef ?? currentMonthRef()
  if (!isMonthRef(monthRef)) errors.monthRef = 'Mês inválido.'

  const dueDay = toInteger(raw.dueDay)
  if (dueDay === null || dueDay < DUE_DAY_MIN || dueDay > DUE_DAY_MAX) {
    errors.dueDay = `Informe um dia de vencimento entre ${DUE_DAY_MIN} e ${DUE_DAY_MAX}.`
  }

  let notes: string | null = null
  if (raw.notes !== undefined && raw.notes !== null && raw.notes !== '') {
    if (typeof raw.notes !== 'string') {
      errors.notes = 'Observações inválidas.'
    } else {
      const trimmed = raw.notes.trim()
      if (trimmed.length > NOTES_MAX_LENGTH) {
        errors.notes = `As observações devem ter no máximo ${NOTES_MAX_LENGTH} caracteres.`
      }
      notes = trimmed || null
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  return {
    ok: true,
    data: {
      title,
      amount,
      category: category as BillCategory,
      monthRef: monthRef as string,
      dueDay: dueDay as number,
      isFixed: raw.isFixed === true,
      notes,
    },
  }
}
