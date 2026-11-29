// Pure list filters and counters (FR-3, FR-7, FR-8, AC-11, AC-12).

import { endOfDay, toDate } from './dates'
import type { Task, TaskView } from './types'

export function isOpen(task: Pick<Task, 'status'>): boolean {
  return task.status === 'PENDENTE' || task.status === 'EM_ANDAMENTO'
}

export function isUrgent(task: Task): boolean {
  return isOpen(task) && (task.priority === 'URGENTE' || task.category === 'URGENTE')
}

/**
 * Open tasks are "for today" when they are due today, overdue, or have no due
 * date at all (one-off tasks created without a date still belong to the day).
 */
export function isDueTodayOrOverdue(task: Task, now: Date = new Date()): boolean {
  if (!task.nextDueDate) return true
  return toDate(task.nextDueDate).getTime() <= endOfDay(now).getTime()
}

function dueTime(task: Task): number {
  return task.nextDueDate ? toDate(task.nextDueDate).getTime() : Number.POSITIVE_INFINITY
}

function completedTime(task: Task): number {
  return task.completedAt ? toDate(task.completedAt).getTime() : 0
}

export function filterTasks(tasks: Task[], view: TaskView, now: Date = new Date()): Task[] {
  switch (view) {
    case 'hoje':
      return tasks.filter((task) => isOpen(task) && isDueTodayOrOverdue(task, now)).sort((a, b) => dueTime(a) - dueTime(b))
    case 'urgentes':
      return tasks.filter(isUrgent).sort((a, b) => dueTime(a) - dueTime(b))
    case 'rotinas':
      return tasks.filter((task) => isOpen(task) && task.isRecurring).sort((a, b) => dueTime(a) - dueTime(b))
    case 'historico':
      return tasks.filter((task) => task.status === 'CONCLUIDA').sort((a, b) => completedTime(b) - completedTime(a))
  }
}

/** Number of open tasks; drives the Histórico badge (FR-8). */
export function countOpen(tasks: Task[]): number {
  return tasks.filter(isOpen).length
}

export function firstUrgentOpen(tasks: Task[]): Task | undefined {
  return tasks.filter(isUrgent).sort((a, b) => dueTime(a) - dueTime(b))[0]
}
