import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { toApiBill } from '@/lib/serialize'
import { isProfile } from '@/lib/types'

export const dynamic = 'force-dynamic'

type RouteContext = { params: Promise<{ id: string }> }

/**
 * One-tap payment (FR-4). The conditional UPDATE makes it idempotent and atomic:
 * only a PENDENTE bill flips, so a second request from the other phone keeps the
 * original paidBy/paidAt instead of churning state (AC-5).
 */
export async function POST(request: Request, { params }: RouteContext) {
  const { id } = await params

  let body: { profile?: unknown }
  try {
    body = (await request.json()) as { profile?: unknown }
  } catch {
    return NextResponse.json({ errors: { form: 'Dados inválidos.' } }, { status: 400 })
  }

  if (!isProfile(body.profile)) {
    return NextResponse.json({ errors: { profile: 'Perfil inválido.' } }, { status: 400 })
  }

  const updated = await prisma.bill.updateMany({
    where: { id, status: 'PENDENTE' },
    data: { status: 'PAGO', paidBy: body.profile, paidAt: new Date() },
  })

  const bill = await prisma.bill.findUnique({ where: { id } })
  if (!bill) return NextResponse.json({ errors: { form: 'Conta não encontrada.' } }, { status: 404 })

  return NextResponse.json({ bill: toApiBill(bill), changed: updated.count > 0 })
}
