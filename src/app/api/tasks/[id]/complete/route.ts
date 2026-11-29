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

  const existing = await prisma.task.findUnique({ where: { id } })
  if (!existing) return NextResponse.json({ errors: { form: 'Tarefa não encontrada.' } }, { status: 404 })

  if (existing.status === 'CONCLUIDA') {
    return NextResponse.json({ task: toApiTask(existing), next: null })
  }

  const plan = planCompletion(toApiTask(existing), new Date(), body.profile)

  const [completed, next] = await prisma.$transaction([
    prisma.task.update({
      where: { id },
      data: {
        status: 'CONCLUIDA',
        completedAt: plan.completedAt,
        completedBy: plan.completedBy,
      },
    }),
    ...(plan.next ? [prisma.task.create({ data: plan.next })] : []),
  ])

  return NextResponse.json({
    task: toApiTask(completed),
    next: next ? toApiTask(next) : null,
  })
}
