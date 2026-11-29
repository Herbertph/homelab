import { describe, expect, it } from 'vitest'
import { countOpen, filterTasks, firstUrgentOpen, isDueTodayOrOverdue, isUrgent } from './filters'
import type { Task } from './types'

const NOW = new Date('2026-11-29T15:00:00.000Z') // Sunday 12:00 in São Paulo

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: overrides.id ?? Math.random().toString(36).slice(2),
    title: 'Tarefa',
    description: null,
    category: 'ROTINA',
    priority: 'NORMAL',
    status: 'PENDENTE',
    assignedTo: 'NINGUEM',
    isRecurring: false,
    recurrenceRule: null,
    nextDueDate: null,
    createdAt: '2026-11-20T12:00:00.000Z',
    completedAt: null,
    completedBy: null,
    ...overrides,
  }
}

describe('isUrgent', () => {
  it('flags open tasks with urgent priority or urgent category', () => {
    expect(isUrgent(makeTask({ priority: 'URGENTE' }))).toBe(true)
    expect(isUrgent(makeTask({ category: 'URGENTE' }))).toBe(true)
    expect(isUrgent(makeTask())).toBe(false)
  })

  it('ignores completed tasks', () => {
    expect(isUrgent(makeTask({ priority: 'URGENTE', status: 'CONCLUIDA' }))).toBe(false)
  })
})

describe('isDueTodayOrOverdue', () => {
  it('accepts today, overdue and undated tasks', () => {
    expect(isDueTodayOrOverdue(makeTask({ nextDueDate: '2026-11-29T21:00:00.000Z' }), NOW)).toBe(true)
    expect(isDueTodayOrOverdue(makeTask({ nextDueDate: '2026-11-25T21:00:00.000Z' }), NOW)).toBe(true)
    expect(isDueTodayOrOverdue(makeTask({ nextDueDate: null }), NOW)).toBe(true)
  })

  it('rejects tasks due after today', () => {
    expect(isDueTodayOrOverdue(makeTask({ nextDueDate: '2026-12-01T12:00:00.000Z' }), NOW)).toBe(false)
  })
})

describe('filterTasks', () => {
  const overdue = makeTask({ id: 'overdue', title: 'Vencida', nextDueDate: '2026-11-25T12:00:00.000Z' })
  const today = makeTask({ id: 'today', title: 'Hoje', nextDueDate: '2026-11-29T21:00:00.000Z' })
  const later = makeTask({ id: 'later', title: 'Depois', nextDueDate: '2026-12-10T12:00:00.000Z' })
  const undated = makeTask({ id: 'undated', title: 'Sem data' })
  const urgent = makeTask({
    id: 'urgent',
    title: 'Urgente',
    priority: 'URGENTE',
    status: 'EM_ANDAMENTO',
    nextDueDate: '2026-11-29T12:00:00.000Z',
  })
  const routine = makeTask({ id: 'routine', title: 'Rotina', isRecurring: true, recurrenceRule: 'SEMANAL', nextDueDate: '2026-12-06T12:00:00.000Z' })
  const done = makeTask({ id: 'done', title: 'Concluída', status: 'CONCLUIDA', completedAt: '2026-11-28T14:32:00.000Z', completedBy: 'HERBERT' })
  const doneOlder = makeTask({ id: 'done-older', title: 'Concluída antes', status: 'CONCLUIDA', completedAt: '2026-11-20T10:00:00.000Z', completedBy: 'JESSIKA' })
  const tasks = [overdue, today, later, undated, urgent, routine, done, doneOlder]

  it('AC-11: Hoje shows open tasks due today or overdue, urgent first then soonest', () => {
    expect(filterTasks(tasks, 'hoje', NOW).map((task) => task.id)).toEqual([
      'urgent',
      'overdue',
      'today',
      'undated',
    ])
  })

  it('AC-11: Urgentes shows open urgent tasks only', () => {
    expect(filterTasks(tasks, 'urgentes', NOW).map((task) => task.id)).toEqual(['urgent'])
  })

  it('AC-11: Rotinas shows open recurring tasks', () => {
    expect(filterTasks(tasks, 'rotinas', NOW).map((task) => task.id)).toEqual(['routine'])
  })

  it('AC-11: Histórico shows completed tasks newest first', () => {
    expect(filterTasks(tasks, 'historico', NOW).map((task) => task.id)).toEqual(['done', 'done-older'])
  })
})

describe('countOpen', () => {
  it('AC-12: counts PENDENTE plus EM_ANDAMENTO tasks', () => {
    const tasks = [
      makeTask({ status: 'PENDENTE' }),
      makeTask({ status: 'EM_ANDAMENTO' }),
      makeTask({ status: 'PENDENTE' }),
      makeTask({ status: 'CONCLUIDA', completedAt: '2026-11-28T14:32:00.000Z' }),
    ]

    expect(countOpen(tasks)).toBe(3)
  })
})

describe('firstUrgentOpen', () => {
  it('returns the earliest due urgent task', () => {
    const late = makeTask({ id: 'late', priority: 'URGENTE', nextDueDate: '2026-12-10T12:00:00.000Z' })
    const early = makeTask({ id: 'early', category: 'URGENTE', nextDueDate: '2026-11-25T12:00:00.000Z' })

    expect(firstUrgentOpen([late, early])?.id).toBe('early')
    expect(firstUrgentOpen([makeTask()])).toBeUndefined()
  })
})
