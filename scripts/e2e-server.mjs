// Boots a throwaway dev server for the Playwright suite on its own port,
// against its own SQLite file, so it never touches the homelab instance (:4545).
//
// Two modes share this script:
//   node scripts/e2e-server.mjs           keyed app on :3123, replies come from the fake Anthropic server
//   node scripts/e2e-server.mjs --no-key  app without ANTHROPIC_API_KEY on :3124 (missing-key flows)
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const noKey = process.argv.includes('--no-key')
const port = process.env.E2E_PORT ?? (noKey ? '3124' : '3123')

mkdirSync(path.join(root, 'data'), { recursive: true })

process.env.DATABASE_URL = `file:../data/${noKey ? 'e2e-no-key.db' : 'e2e.db'}`
process.env.NEXT_TELEMETRY_DISABLED = '1'
process.env.NEXT_DIST_DIR = noKey ? '.next-no-key' : (process.env.NEXT_DIST_DIR ?? '.next')

if (noKey) {
  // Missing-key mode: no assistant credentials at all, tiny rate budget for the 429 test.
  // The vars are set to empty strings (not deleted) because Next only fills `.env`
  // values for variables that are `undefined` — a real key in a developer's `.env`
  // must never reach this instance (or the real Anthropic API).
  process.env.ANTHROPIC_API_KEY = ''
  process.env.ANTHROPIC_BASE_URL = ''
  process.env.ANTHROPIC_MODEL = ''
  process.env.CHAT_RATE_LIMIT_PER_HOUR = process.env.CHAT_RATE_LIMIT_PER_HOUR ?? '2'
} else {
  process.env.ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY ?? 'e2e-fake-key'
  process.env.ANTHROPIC_BASE_URL = process.env.ANTHROPIC_BASE_URL ?? 'http://127.0.0.1:3900'
  process.env.ANTHROPIC_MODEL = process.env.ANTHROPIC_MODEL ?? 'claude-e2e-fake'
  process.env.CHAT_RATE_LIMIT_PER_HOUR = process.env.CHAT_RATE_LIMIT_PER_HOUR ?? '1000'
}

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: root, env: process.env, stdio: 'inherit' })
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`${command} exited with ${code}`))))
  })
}

await run(process.execPath, [path.join(root, 'node_modules/prisma/build/index.js'), 'migrate', 'deploy'])

const server = spawn(
  process.execPath,
  [path.join(root, 'node_modules/next/dist/bin/next'), 'dev', '-p', port, '-H', '127.0.0.1'],
  { cwd: root, env: process.env, stdio: 'inherit' },
)

const shutdown = () => server.kill()
process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)
server.on('exit', (code) => process.exit(code ?? 0))

// `next dev` compiles routes on first request. Warm the chat routes first (they are the
// heaviest and the chat tab fetches on mount), then every other page route, so a
// client-side navigation or first fetch in a test never races an on-demand compile.
const ROUTES = ['/casal', '/inicio', '/rotinas', '/contas', '/balanca', '/historico']
const API_ROUTES = ['/api/chat/messages', '/api/tasks', '/api/bills', '/api/balance']

async function waitUntilReady(url, timeoutMs = 120_000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url)
      if (response.ok) return true
    } catch {
      // server still booting
    }
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
  return false
}

void (async () => {
  const base = `http://127.0.0.1:${port}`
  if (!(await waitUntilReady(`${base}/inicio`))) return
  for (const route of [...API_ROUTES, ...ROUTES]) {
    try {
      await fetch(`${base}${route}`)
    } catch {
      // best effort: a failed warm-up only costs the test its own compile time
    }
  }
  // POST routes compile on first hit too; empty bodies (or unknown ids) are rejected
  // before any write, so the warm-up stays side-effect free.
  const POST_WARMUPS = [
    { path: '/api/tasks', body: {} },
    { path: '/api/tasks/__warmup/claim', body: { profile: 'HERBERT' } },
    { path: '/api/tasks/__warmup/complete', body: { profile: 'HERBERT' } },
    { path: '/api/bills', body: {} },
    { path: '/api/bills/__warmup/pay', body: { profile: 'HERBERT' } },
    { path: '/api/bills/__warmup/unpay', body: {} },
    { path: '/api/bills/copy-fixed', body: {} },
    { path: '/api/chat/messages', body: {} },
  ]

  for (const warmup of POST_WARMUPS) {
    try {
      await fetch(`${base}${warmup.path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(warmup.body),
      })
    } catch {
      // best effort
    }
  }
})()
