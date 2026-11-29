import { describe, expect, it } from 'vitest'
import { formatAmountInput, formatCurrency, parseAmount } from './currency'

describe('parseAmount', () => {
  it('AC-6: parses the two accepted decimal separators', () => {
    expect(parseAmount('245,90')).toBe(245.9)
    expect(parseAmount('245.90')).toBe(245.9)
  })

  it('parses thousand groups', () => {
    expect(parseAmount('1.240,00')).toBe(1240)
    expect(parseAmount('1.240')).toBe(1240)
    expect(parseAmount('1,240.00')).toBe(1240)
  })

  it('strips the currency symbol and spaces (including non-breaking ones)', () => {
    expect(parseAmount('R$ 89,50')).toBe(89.5)
    expect(parseAmount('R$\u00a01.234,56')).toBe(1234.56)
  })

  it('accepts plain integers and numbers', () => {
    expect(parseAmount('1240')).toBe(1240)
    expect(parseAmount(245.9)).toBe(245.9)
  })

  it('rounds to two decimals', () => {
    expect(parseAmount('245,999')).toBe(246)
    expect(parseAmount(1.005)).toBe(1.01)
  })

  it('keeps the sign so validation can reject non-positive values', () => {
    expect(parseAmount('-5')).toBe(-5)
    expect(parseAmount('0')).toBe(0)
  })

  it('rejects empty, malformed and non-numeric input', () => {
    expect(parseAmount('')).toBeNull()
    expect(parseAmount('   ')).toBeNull()
    expect(parseAmount('abc')).toBeNull()
    expect(parseAmount('12a,00')).toBeNull()
    expect(parseAmount(null)).toBeNull()
    expect(parseAmount(Number.NaN)).toBeNull()
  })
})

describe('formatCurrency', () => {
  it('AC-2: formats with pt-BR grouping and two decimals', () => {
    expect(formatCurrency(1240)).toBe('R$ 1.240,00')
    expect(formatCurrency(850)).toBe('R$ 850,00')
    expect(formatCurrency(390)).toBe('R$ 390,00')
    expect(formatCurrency(0)).toBe('R$ 0,00')
  })

  it('formats cents and the maximum amount', () => {
    expect(formatCurrency(245.9)).toBe('R$ 245,90')
    expect(formatCurrency(999999.99)).toBe('R$ 999.999,99')
  })
})

describe('formatAmountInput', () => {
  it('round-trips through parseAmount', () => {
    const formatted = formatAmountInput(1240)
    expect(formatted).toBe('1.240,00')
    expect(parseAmount(formatted)).toBe(1240)
    expect(formatAmountInput(245.9)).toBe('245,90')
  })
})
