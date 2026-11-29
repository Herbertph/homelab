import { NextResponse } from 'next/server'
import { isMonthRef } from '@/lib/duedate'
import { prisma } from '@/lib/prisma'
import { toApiBill } from '@/lib/serialize'
import { validateBillInput } from '@/lib/validation'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const month = new URL(request.url).searchParams.get('month')
  if (month !== null && !isMonthRef(month)) {
    return NextResponse.json({ errors: { month: 'Mês inválido.' } }, { status: 400 })
  }

  const bills = await prisma.bill.findMany({
    where: month ? { monthRef: month } : undefined,
    orderBy: [{ monthRef: 'desc' }, { dueDay: 'asc' }, { createdAt: 'asc' }],
  })

  return NextResponse.json({ bills: bills.map(toApiBill) })
}

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ errors: { form: 'Dados inválidos.' } }, { status: 400 })
  }

  const result = validateBillInput(body)
  if (!result.ok) return NextResponse.json({ errors: result.errors }, { status: 400 })

  const bill = await prisma.bill.create({
    data: { ...result.data, status: 'PENDENTE', paidBy: 'NINGUEM', paidAt: null },
  })

  return NextResponse.json({ bill: toApiBill(bill) }, { status: 201 })
}
