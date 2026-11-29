import { NextResponse } from 'next/server'
import { planCompletion } from '@/lib/completion'
import { prisma } from '@/lib/prisma'
import { toApiTask } from '@/lib/serialize'
import { isProfile } from '@/lib/types'

export const dynamic = 'force-dynamic'

type RouteContext = { params: Promise<{ id: string }> }

/** One-tap "Concluir" (FR-5) plus recurring regeneration (FR-6). */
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

  const completedAt = new Date()

  // Claim the completion with one conditional UPDATE: concurrent taps for the
  // same occurrence can only match once, so only one request regenerates it.
  const claimed = await prisma.task.updateMany({
    where: { id, status: { in: ['PENDENTE', 'EM_ANDAMENTO'] } },
    data: { status: 'CONCLUIDA', completedAt, completedBy: body.profile },
  })

  const completed = await prisma.task.findUnique({ where: { id } })
  if (!completed) return NextResponse.json({ errors: { form: 'Tarefa não encontrada.' } }, { status: 404 })

  if (claimed.count === 0) {
    // Already completed (double tap): answer without creating a second occurrence.
    return NextResponse.json({ task: toApiTask(completed), next: null })
  }

  const plan = planCompletion(toApiTask(completed), completedAt, body.profile)
  const next = plan.next ? await prisma.task.create({ data: plan.next }) : null

  return NextResponse.json({
    task: toApiTask(completed),
    next: next ? toApiTask(next) : null,
  })
}
