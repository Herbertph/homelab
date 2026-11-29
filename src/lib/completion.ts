// Pure completion planning (FR-5, FR-6, AC-8, AC-9, AC-10).
// The API route persists what this function returns.

import { nextOccurrence } from './recurrence'
import type { Category, Priority, Profile, RecurrenceRule } from './types'

export interface NextOccurrenceData {
  title: string
  description: string | null
  category: Category
  priority: Priority
  status: 'PENDENTE'
  assignedTo: 'NINGUEM'
  isRecurring: true
  recurrenceRule: RecurrenceRule
  nextDueDate: Date
}

export interface CompletionPlan {
  completedAt: Date
  completedBy: Profile
  next: NextOccurrenceData | null
}

export interface CompletableTask {
  title: string
  description: string | null
  category: Category
  priority: Priority
  isRecurring: boolean
  recurrenceRule: RecurrenceRule | null
  nextDueDate: Date | string | null
}

export function planCompletion(
  task: CompletableTask,
  completedAt: Date,
  completedBy: Profile,
): CompletionPlan {
  if (!task.isRecurring || !task.recurrenceRule) {
    return { completedAt, completedBy, next: null }
  }

  return {
    completedAt,
    completedBy,
    next: {
      title: task.title,
      description: task.description,
      category: task.category,
      priority: task.priority,
      status: 'PENDENTE',
      assignedTo: 'NINGUEM',
      isRecurring: true,
      recurrenceRule: task.recurrenceRule,
      nextDueDate: nextOccurrence(
        task.nextDueDate ? new Date(task.nextDueDate) : null,
        completedAt,
        task.recurrenceRule,
      ),
    },
  }
}
