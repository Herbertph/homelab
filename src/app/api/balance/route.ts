import { NextResponse } from 'next/server'
import { computeBalance, windowStart, type BalanceTaskInput } from '@/lib/balance'
import { prisma } from '@/lib/prisma'
import type { Assignee, Profile, Status } from '@/lib/types'

export const dynamic = 'force-dynamic'

const SELECTED_FIELDS = {
  id: true,
  status: true,
  assignedTo: true,
  completedBy: true,
  completedAt: true,
} as const

/** Workload summary for the last 30 days, filtered server-side (FR-3). */
export async function GET() {
  const now = new Date()
  const start = windowStart(now)

  const [open, completed] = await Promise.all([
    prisma.task.findMany({
      where: { status: { in: ['PENDENTE', 'EM_ANDAMENTO'] } },
      select: SELECTED_FIELDS,
    }),
    prisma.task.findMany({
      where: { status: 'CONCLUIDA', completedAt: { gte: start } },
      select: SELECTED_FIELDS,
    }),
  ])

  const tasks: BalanceTaskInput[] = [...open, ...completed].map((row) => ({
    id: row.id,
    status: row.status as Status,
    assignedTo: row.assignedTo as Assignee,
    completedBy: row.completedBy as Profile | null,
    completedAt: row.completedAt,
  }))

  return NextResponse.json({
    balance: computeBalance(tasks, now),
    generatedAt: now.toISOString(),
  })
}
