import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { toApiBill } from '@/lib/serialize'
import { validateBillInput } from '@/lib/validation'

export const dynamic = 'force-dynamic'

type RouteContext = { params: Promise<{ id: string }> }

/** Paid bills stay editable (spec assumption 1); pay state is only changed by pay/unpay. */
export async function PATCH(request: Request, { params }: RouteContext) {
  const { id } = await params
  const existing = await prisma.bill.findUnique({ where: { id } })
  if (!existing) return NextResponse.json({ errors: { form: 'Conta não encontrada.' } }, { status: 404 })

  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ errors: { form: 'Dados inválidos.' } }, { status: 400 })
  }

  const result = validateBillInput({
    title: existing.title,
    amount: existing.amount,
    category: existing.category,
    monthRef: existing.monthRef,
    dueDay: existing.dueDay,
    isFixed: existing.isFixed,
    notes: existing.notes,
    ...body,
  })
  if (!result.ok) return NextResponse.json({ errors: result.errors }, { status: 400 })

  const bill = await prisma.bill.update({ where: { id }, data: result.data })
  return NextResponse.json({ bill: toApiBill(bill) })
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const { id } = await params
  const deleted = await prisma.bill.deleteMany({ where: { id } })
  if (deleted.count === 0) {
    return NextResponse.json({ errors: { form: 'Conta não encontrada.' } }, { status: 404 })
  }
  return new NextResponse(null, { status: 204 })
}
