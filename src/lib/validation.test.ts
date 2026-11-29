import { describe, expect, it } from 'vitest'
import { validateTaskInput } from './validation'

describe('validateTaskInput', () => {
  it('AC-3: accepts a complete task and trims the title', () => {
    const result = validateTaskInput({
      title: '  Trocar lâmpada da sala  ',
      category: 'MANUTENCAO',
      priority: 'NORMAL',
      assignedTo: 'HERBERT',
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.title).toBe('Trocar lâmpada da sala')
    expect(result.data.category).toBe('MANUTENCAO')
    expect(result.data.assignedTo).toBe('HERBERT')
    expect(result.data.isRecurring).toBe(false)
    expect(result.data.nextDueDate).toBeNull()
  })

  it('AC-4: rejects a blank title', () => {
    const result = validateTaskInput({ title: '   ' })

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.title).toBeTruthy()
  })

  it('AC-4: rejects titles longer than 120 characters', () => {
    const result = validateTaskInput({ title: 'a'.repeat(121) })

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.title).toBeTruthy()
  })

  it('AC-4: accepts exactly 120 characters', () => {
    expect(validateTaskInput({ title: 'a'.repeat(120) }).ok).toBe(true)
  })

  it('AC-4: rejects descriptions longer than 500 characters', () => {
    const result = validateTaskInput({ title: 'Ok', description: 'b'.repeat(501) })

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.description).toBeTruthy()
  })

  it('turns an empty description into null', () => {
    const result = validateTaskInput({ title: 'Ok', description: '   ' })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.description).toBeNull()
  })

  it('rejects unknown categories, priorities and assignees', () => {
    const result = validateTaskInput({ title: 'Ok', category: 'X', priority: 'Y', assignedTo: 'Z' })

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(Object.keys(result.errors).sort()).toEqual(['assignedTo', 'category', 'priority'])
  })

  it('requires a rule and a valid due date for recurring tasks', () => {
    const missing = validateTaskInput({ title: 'Ok', isRecurring: true })
    const invalid = validateTaskInput({ title: 'Ok', isRecurring: true, recurrenceRule: 'DIARIA', nextDueDate: 'nope' })

    expect(missing.ok).toBe(false)
    expect(invalid.ok).toBe(false)
    if (missing.ok || invalid.ok) return
    expect(missing.errors.recurrenceRule).toBeTruthy()
    expect(invalid.errors.nextDueDate).toBeTruthy()
  })

  it('accepts a recurring task with rule and due date', () => {
    const result = validateTaskInput({
      title: 'Limpar caixa de areia',
      isRecurring: true,
      recurrenceRule: 'DIARIA',
      nextDueDate: '2026-11-29T21:30:00.000Z',
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.recurrenceRule).toBe('DIARIA')
    expect(result.data.nextDueDate?.toISOString()).toBe('2026-11-29T21:30:00.000Z')
  })
})
