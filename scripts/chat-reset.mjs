// Wipes the chat table for the Playwright suite: assistant messages cannot be deleted
// through the API (by design), so e2e setup resets them at the database level.
// Usage: DATABASE_URL=file:../data/e2e.db node scripts/chat-reset.mjs
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient({
  datasourceUrl: process.env.DATABASE_URL ?? 'file:../data/e2e.db',
})

await prisma.chatMessage.deleteMany()
await prisma.$disconnect()
