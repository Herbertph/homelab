import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { toApiTask } from '@/lib/serialize'
import { validateTaskInput } from '@/lib/validation'

export const dynamic = 'force-dynamic'

type RouteContext = { params: Promise<{ id: string }> }

export async function PATCH(request: Request, { params }: RouteContext) {
  const { id } = await params
  const existing = await prisma.task.findUnique({ where: { id } })
  if (!existing) return NextResponse.json({ errors: { form: 'Tarefa não encontrada.' } }, { status: 404 })

  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ errors: { form: 'Dados inválidos.' } }, { status: 400 })
  }

  const result = validateTaskInput({
    title: existing.title,
    description: existing.description,
    category: existing.category,
    priority: existing.priority,
    assignedTo: existing.assignedTo,
    isRecurring: existing.isRecurring,
    recurrenceRule: existing.recurrenceRule,
    nextDueDate: existing.nextDueDate,
    ...body,
  })
  if (!result.ok) return NextResponse.json({ errors: result.errors }, { status: 400 })

  const task = await prisma.task.update({
    where: { id },
    data: result.data,
  })

  return NextResponse.json({ task: toApiTask(task) })
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const { id } = await params
  const deleted = await prisma.task.deleteMany({ where: { id } })
  if (deleted.count === 0) {
    return NextResponse.json({ errors: { form: 'Tarefa não encontrada.' } }, { status: 404 })
  }
  return new NextResponse(null, { status: 204 })
}
