import type { Task as TaskRow } from '@prisma/client'
import type {
  Assignee,
  Category,
  Priority,
  Profile,
  RecurrenceRule,
  Status,
  Task,
} from './types'

/** Maps a Prisma row to the JSON shape served by the API. */
export function toApiTask(row: TaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category as Category,
    priority: row.priority as Priority,
    status: row.status as Status,
    assignedTo: row.assignedTo as Assignee,
    isRecurring: row.isRecurring,
    recurrenceRule: (row.recurrenceRule as RecurrenceRule | null) ?? null,
    nextDueDate: row.nextDueDate?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    completedAt: row.completedAt?.toISOString() ?? null,
    completedBy: (row.completedBy as Profile | null) ?? null,
  }
}
