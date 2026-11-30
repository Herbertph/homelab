import type { Bill as BillRow, ChatMessage as ChatMessageRow, Task as TaskRow } from '@prisma/client'
import type {
  Assignee,
  Bill,
  BillCategory,
  BillStatus,
  Category,
  ChatAuthor,
  ChatMessage,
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

/** Maps a Prisma bill row to the JSON shape served by the API. */
export function toApiBill(row: BillRow): Bill {
  return {
    id: row.id,
    title: row.title,
    amount: row.amount,
    category: row.category as BillCategory,
    monthRef: row.monthRef,
    dueDay: row.dueDay,
    isFixed: row.isFixed,
    status: row.status as BillStatus,
    paidBy: row.paidBy as Assignee,
    paidAt: row.paidAt?.toISOString() ?? null,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
  }
}

/** Maps a Prisma chat row to the JSON shape served by the API. */
export function toApiChatMessage(row: ChatMessageRow): ChatMessage {
  return {
    id: row.id,
    author: row.author as ChatAuthor,
    content: row.content,
    createdAt: row.createdAt.toISOString(),
  }
}
