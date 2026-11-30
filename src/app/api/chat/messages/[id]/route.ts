import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { isProfile } from '@/lib/types'

export const dynamic = 'force-dynamic'

type RouteContext = { params: Promise<{ id: string }> }

/** FR-9: a resident can delete only their own messages; assistant messages are permanent. */
export async function DELETE(request: Request, { params }: RouteContext) {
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

  const message = await prisma.chatMessage.findUnique({ where: { id } })
  if (!message) {
    return NextResponse.json({ errors: { form: 'Mensagem não encontrada.' } }, { status: 404 })
  }

  if (message.author === 'ASSISTANT') {
    return NextResponse.json(
      { errors: { form: 'As mensagens do assistente não podem ser excluídas.' } },
      { status: 403 },
    )
  }

  if (message.author !== body.profile) {
    return NextResponse.json(
      { errors: { form: 'Você só pode excluir as suas próprias mensagens.' } },
      { status: 403 },
    )
  }

  await prisma.chatMessage.deleteMany({ where: { id } })
  return new NextResponse(null, { status: 204 })
}
