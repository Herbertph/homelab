// Fake Anthropic Messages API for the Playwright suite: real HTTP, no cost, deterministic.
// Modes let tests exercise auth/overload failures; every request body is kept for assertions.
import { createServer } from 'node:http'

const port = Number(process.env.FAKE_ANTHROPIC_PORT ?? 3900)
const delayMs = Number(process.env.FAKE_ANTHROPIC_DELAY_MS ?? 350)

let mode = 'ok'
let requests = []

function json(response, status, body) {
  response.writeHead(status, { 'content-type': 'application/json' })
  response.end(JSON.stringify(body))
}

function readBody(request) {
  return new Promise((resolve) => {
    let raw = ''
    request.on('data', (chunk) => {
      raw += chunk
    })
    request.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {})
      } catch {
        resolve({})
      }
    })
  })
}

function replyText(body) {
  const count = Array.isArray(body.messages) ? body.messages.length : 0
  return `Resposta do assistente (${count} mensagens no contexto).`
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', `http://127.0.0.1:${port}`)

  if (request.method === 'GET' && url.pathname === '/') {
    response.writeHead(200, { 'content-type': 'text/plain' })
    response.end('fake anthropic ok')
    return
  }

  if (request.method === 'GET' && url.pathname === '/__state') {
    json(response, 200, { mode, requests })
    return
  }

  if (request.method === 'POST' && url.pathname === '/__mode') {
    const body = await readBody(request)
    mode = typeof body.mode === 'string' ? body.mode : 'ok'
    json(response, 200, { mode })
    return
  }

  if (request.method === 'POST' && url.pathname === '/__reset') {
    requests = []
    mode = 'ok'
    json(response, 200, { ok: true })
    return
  }

  if (request.method === 'POST' && url.pathname === '/v1/messages') {
    const body = await readBody(request)
    requests.push(body)

    if (mode === 'auth') {
      json(response, 401, {
        type: 'error',
        error: { type: 'authentication_error', message: 'invalid x-api-key' },
      })
      return
    }

    if (mode === 'overloaded') {
      json(response, 529, {
        type: 'error',
        error: { type: 'overloaded_error', message: 'Overloaded' },
      })
      return
    }

    await new Promise((resolve) => setTimeout(resolve, delayMs))

    json(response, 200, {
      id: `msg_fake_${requests.length}`,
      type: 'message',
      role: 'assistant',
      model: body.model ?? 'claude-e2e-fake',
      content: [{ type: 'text', text: replyText(body) }],
      stop_reason: 'end_turn',
      stop_sequence: null,
      usage: { input_tokens: 10, output_tokens: 20 },
    })
    return
  }

  json(response, 404, { type: 'error', error: { type: 'not_found_error', message: 'not found' } })
})

server.listen(port, '127.0.0.1', () => {
  console.log(`fake anthropic listening on http://127.0.0.1:${port}`)
})
