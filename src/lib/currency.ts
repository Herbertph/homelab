// Pure pt-BR currency parsing/formatting (FR-5, AC-6). No Prisma or React imports here.

const NBSP = /\u00a0/g

export const AMOUNT_MAX = 999999.99

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

/**
 * Parses user input into a number of reais.
 * Accepts "245,90", "245.90", "1.240,00", "R$ 89,50" and plain numbers.
 * Returns null when the input is not a finite number.
 */
export function parseAmount(input: unknown): number | null {
  if (typeof input === 'number') return Number.isFinite(input) ? roundMoney(input) : null
  if (typeof input !== 'string') return null

  const cleaned = input.replace(/R\$/gi, '').replace(/\s/g, '').replace(NBSP, '')
  if (!cleaned || !/^-?[\d.,]+$/.test(cleaned)) return null

  const lastComma = cleaned.lastIndexOf(',')
  const lastDot = cleaned.lastIndexOf('.')
  let normalized: string

  if (lastComma >= 0 && lastDot >= 0) {
    // Both separators: the rightmost one is the decimal separator.
    const decimalSeparator = lastComma > lastDot ? ',' : '.'
    const thousandsSeparator = decimalSeparator === ',' ? '.' : ','
    normalized = cleaned.split(thousandsSeparator).join('')
    normalized = normalized.replace(decimalSeparator, '.')
  } else if (lastComma >= 0) {
    normalized = cleaned.split(',').join('.')
  } else if (lastDot >= 0) {
    const digitsAfter = cleaned.length - lastDot - 1
    const digitsBefore = cleaned.slice(0, lastDot).replace('-', '').length
    const singleDot = cleaned.indexOf('.') === lastDot
    // "1.240" is a thousands group; "245.90" is a decimal amount.
    normalized = singleDot && digitsAfter === 3 && digitsBefore > 0 ? cleaned.replace('.', '') : cleaned
  } else {
    normalized = cleaned
  }

  const value = Number(normalized)
  if (!Number.isFinite(value)) return null
  return roundMoney(value)
}

/** "R$ 1.240,00" (regular space, matching the mockups). */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
    .format(amount)
    .replace(NBSP, ' ')
}

/** "1.240,00" — the value shown back inside the amount input after normalisation. */
export function formatAmountInput(amount: number): string {
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}
