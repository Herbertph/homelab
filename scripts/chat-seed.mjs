// Seeds the chat table with N deterministic messages for the Playwright suite
// (no assistant calls, so it does not spend the rate budget or fake API time).
// Usage: DATABASE_URL=file:../data/e2e.db node scripts/chat-seed.mjs 40
import { PrismaClient } from '@prisma/client'

const count = Number(process.argv[2] ?? 40)
const prisma = new PrismaClient({
  datasourceUrl: process.env.DATABASE_URL ?? 'file:../data/e2e.db',
})

await prisma.chatMessage.deleteMany()

const base = Date.now() - count * 60_000
for (let index = 1; index <= count; index += 1) {
  await prisma.chatMessage.create({
    data: {
      author: index % 2 === 0 ? 'JESSIKA' : 'HERBERT',
      content: `mensagem ${index}`,
      createdAt: new Date(base + index * 60_000),
    },
  })
}

await prisma.$disconnect()
