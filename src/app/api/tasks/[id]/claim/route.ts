import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { toApiTask } from '@/lib/serialize'
import { isProfile } from '@/lib/types'

export const dynamic = 'force-dynamic'

type RouteContext = { params: Promise<{ id: string }> }

/** One-tap "Peguei" (FR-4): last person to tap wins. */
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

  const existing = await prisma.task.findUnique({ where: { id } })
  if (!existing) return NextResponse.json({ errors: { form: 'Tarefa não encontrada.' } }, { status: 404 })
  if (existing.status === 'CONCLUIDA') {
    return NextResponse.json({ errors: { form: 'Tarefa já concluída.' } }, { status: 409 })
  }

  const task = await prisma.task.update({
    where: { id },
    data: { status: 'EM_ANDAMENTO', assignedTo: body.profile },
  })

  return NextResponse.json({ task: toApiTask(task) })
}
