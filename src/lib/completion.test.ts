import { describe, expect, it } from 'vitest'
import { planCompletion } from './completion'
import type { Task } from './types'

const COMPLETED_AT = new Date('2026-11-29T14:32:00.000Z')

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-1',
    title: 'Trocar lâmpada da sala',
    description: 'Lâmpada do teto',
    category: 'MANUTENCAO',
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

describe('planCompletion', () => {
  it('AC-8: completes a one-off task without creating a new occurrence', () => {
    const plan = planCompletion(makeTask(), COMPLETED_AT, 'HERBERT')

    expect(plan.completedAt).toBe(COMPLETED_AT)
    expect(plan.completedBy).toBe('HERBERT')
    expect(plan.next).toBeNull()
  })

  it('AC-9: creates the next weekly occurrence from a future due date', () => {
    const plan = planCompletion(
      makeTask({
        isRecurring: true,
        recurrenceRule: 'SEMANAL',
        nextDueDate: '2026-11-30T12:00:00.000Z',
        assignedTo: 'JESSIKA',
      }),
      COMPLETED_AT,
      'JESSIKA',
    )

    expect(plan.next).toEqual({
      title: 'Trocar lâmpada da sala',
      description: 'Lâmpada do teto',
      category: 'MANUTENCAO',
      priority: 'NORMAL',
      status: 'PENDENTE',
      assignedTo: 'NINGUEM',
      isRecurring: true,
      recurrenceRule: 'SEMANAL',
      nextDueDate: new Date('2026-12-07T12:00:00.000Z'),
    })
  })

  it('AC-10: uses the completion date when the recurrence is late', () => {
    const plan = planCompletion(
      makeTask({ isRecurring: true, recurrenceRule: 'DIARIA', nextDueDate: '2026-11-20T12:00:00.000Z' }),
      COMPLETED_AT,
      'HERBERT',
    )

    expect(plan.next?.nextDueDate.toISOString()).toBe('2026-11-30T14:32:00.000Z')
  })

  it('TC-21 (AC-10): a recurring task without a due date counts from completion', () => {
    const plan = planCompletion(
      makeTask({ isRecurring: true, recurrenceRule: 'DIARIA', nextDueDate: null }),
      COMPLETED_AT,
      'HERBERT',
    )

    expect(plan.next?.nextDueDate.toISOString()).toBe('2026-11-30T14:32:00.000Z')
  })

  it('does not carry the previous assignee to the new occurrence', () => {
    const plan = planCompletion(
      makeTask({ isRecurring: true, recurrenceRule: 'MENSAL', nextDueDate: '2026-12-03T13:00:00.000Z', assignedTo: 'HERBERT' }),
      COMPLETED_AT,
      'HERBERT',
    )

    expect(plan.next?.assignedTo).toBe('NINGUEM')
  })
})
