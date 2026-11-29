import { NextResponse } from 'next/server'
import { isMonthRef, previousMonthRef } from '@/lib/duedate'
import { prisma } from '@/lib/prisma'
import { toApiBill } from '@/lib/serialize'

export const dynamic = 'force-dynamic'

/**
 * Copies the previous month's fixed bills into `monthRef` (FR-6, AC-9/AC-10).
 * Runs in one transaction so two concurrent taps cannot duplicate the month.
 */
export async function POST(request: Request) {
  let body: { monthRef?: unknown }
  try {
    body = (await request.json()) as { monthRef?: unknown }
  } catch {
    return NextResponse.json({ errors: { form: 'Dados inválidos.' } }, { status: 400 })
  }

  if (!isMonthRef(body.monthRef)) {
    return NextResponse.json({ errors: { monthRef: 'Mês inválido.' } }, { status: 400 })
  }

  const monthRef = body.monthRef
  const previous = previousMonthRef(monthRef)

  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.bill.count({ where: { monthRef } })
    if (existing > 0) return { outcome: 'conflict' as const }

    const fixed = await tx.bill.findMany({ where: { monthRef: previous, isFixed: true } })
    if (fixed.length === 0) return { outcome: 'empty' as const }

    const created: Awaited<ReturnType<typeof tx.bill.create>>[] = []
    for (const source of fixed) {
      created.push(
        await tx.bill.create({
          data: {
            title: source.title,
            amount: source.amount,
            category: source.category,
            monthRef,
            dueDay: source.dueDay,
            isFixed: source.isFixed,
            notes: source.notes,
            status: 'PENDENTE',
            paidBy: 'NINGUEM',
            paidAt: null,
          },
        }),
      )
    }
    return { outcome: 'created' as const, created }
  })

  if (result.outcome === 'conflict') {
    return NextResponse.json({ errors: { form: 'Este mês já tem contas.' } }, { status: 409 })
  }
  if (result.outcome === 'empty') {
    return NextResponse.json({ copied: 0, bills: [] })
  }

  return NextResponse.json(
    { copied: result.created.length, bills: result.created.map(toApiBill) },
    { status: 201 },
  )
}
