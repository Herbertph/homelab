import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { toApiTask } from '@/lib/serialize'
import { validateTaskInput } from '@/lib/validation'

export const dynamic = 'force-dynamic'

export async function GET() {
  const tasks = await prisma.task.findMany({ orderBy: { createdAt: 'desc' } })
  return NextResponse.json({ tasks: tasks.map(toApiTask) })
}

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ errors: { form: 'Dados inválidos.' } }, { status: 400 })
  }

  const result = validateTaskInput(body)
  if (!result.ok) return NextResponse.json({ errors: result.errors }, { status: 400 })

  const task = await prisma.task.create({
    data: { ...result.data, status: 'PENDENTE' },
  })

  return NextResponse.json({ task: toApiTask(task) }, { status: 201 })
}
