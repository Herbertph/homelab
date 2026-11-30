// Boots a throwaway dev server for the Playwright suite on its own port,
// against its own SQLite file, so it never touches the homelab instance (:4545).
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const port = process.env.E2E_PORT ?? '3123'

mkdirSync(path.join(root, 'data'), { recursive: true })

process.env.DATABASE_URL = 'file:../data/e2e.db'
process.env.NEXT_TELEMETRY_DISABLED = '1'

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

// `next dev` compiles routes on first request. Warm every page route once so a
// client-side <Link> click in a test never races an on-demand compile.
const ROUTES = ['/inicio', '/rotinas', '/contas', '/balanca', '/historico']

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
  for (const route of ROUTES) {
    try {
      await fetch(`${base}${route}`)
    } catch {
      // best effort: a failed warm-up only costs the test its own compile time
    }
  }
})()
