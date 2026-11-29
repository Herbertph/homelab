import { describe, expect, it } from 'vitest'
import { validateBillInput, validateTaskInput } from './validation'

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

describe('validateBillInput', () => {
  const valid = { title: 'Energia Enel', amount: '245,90', monthRef: '2026-11', dueDay: 10 }

  it('accepts a valid bill and normalises the amount (AC-6)', () => {
    const result = validateBillInput(valid)

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.title).toBe('Energia Enel')
    expect(result.data.amount).toBe(245.9)
    expect(result.data.category).toBe('OUTROS')
    expect(result.data.monthRef).toBe('2026-11')
    expect(result.data.dueDay).toBe(10)
    expect(result.data.isFixed).toBe(false)
    expect(result.data.notes).toBeNull()
  })

  it('AC-6: rejects a blank title', () => {
    const result = validateBillInput({ ...valid, title: '  ' })

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.title).toBeTruthy()
  })

  it('AC-6: rejects titles longer than 120 characters', () => {
    expect(validateBillInput({ ...valid, title: 'a'.repeat(121) }).ok).toBe(false)
  })

  it('AC-6: rejects zero, negative, unparseable and oversized amounts', () => {
    for (const amount of [0, '0', '-5', 'abc', '', 1000000, '1000000,01']) {
      const result = validateBillInput({ ...valid, amount })
      expect(result.ok, `amount ${String(amount)} should be rejected`).toBe(false)
    }
  })

  it('AC-6: accepts the maximum amount', () => {
    expect(validateBillInput({ ...valid, amount: 999999.99 }).ok).toBe(true)
  })

  it('AC-6: rejects due days outside 1-31 and non-integers', () => {
    for (const dueDay of [0, 32, -1, 1.5, 'x']) {
      const result = validateBillInput({ ...valid, dueDay })
      expect(result.ok, `due day ${String(dueDay)} should be rejected`).toBe(false)
    }
    expect(validateBillInput({ ...valid, dueDay: 31 }).ok).toBe(true)
    expect(validateBillInput({ ...valid, dueDay: '15' }).ok).toBe(true)
  })

  it('AC-6: rejects notes longer than 500 characters', () => {
    const result = validateBillInput({ ...valid, notes: 'n'.repeat(501) })

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.notes).toBeTruthy()
  })

  it('rejects an invalid month and unknown categories', () => {
    const result = validateBillInput({ ...valid, monthRef: '2026-13', category: 'NOPE' })

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(Object.keys(result.errors).sort()).toEqual(['category', 'monthRef'])
  })

  it('keeps the fixed flag and trims notes', () => {
    const result = validateBillInput({ ...valid, isFixed: true, notes: '  Pix 123  ' })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.isFixed).toBe(true)
    expect(result.data.notes).toBe('Pix 123')
  })
})
