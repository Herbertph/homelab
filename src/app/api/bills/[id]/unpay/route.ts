import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { toApiBill } from '@/lib/serialize'

export const dynamic = 'force-dynamic'

type RouteContext = { params: Promise<{ id: string }> }

/** Undo an accidental payment (FR-4, AC-4): clears paidBy/paidAt atomically. */
export async function POST(_request: Request, { params }: RouteContext) {
  const { id } = await params

  const updated = await prisma.bill.updateMany({
    where: { id, status: 'PAGO' },
    data: { status: 'PENDENTE', paidBy: 'NINGUEM', paidAt: null },
  })

  const bill = await prisma.bill.findUnique({ where: { id } })
  if (!bill) return NextResponse.json({ errors: { form: 'Conta não encontrada.' } }, { status: 404 })

  return NextResponse.json({ bill: toApiBill(bill), changed: updated.count > 0 })
}
