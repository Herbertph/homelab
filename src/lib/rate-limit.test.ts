import { describe, expect, it } from 'vitest'
import {
  CHAT_RATE_LIMIT_MESSAGE,
  DEFAULT_CHAT_RATE_LIMIT_PER_HOUR,
  createRateLimiter,
  rateLimitFromEnv,
} from './rate-limit'

const HOUR = 60 * 60 * 1000

describe('createRateLimiter', () => {
  it('AC-10: allows 20 generations per hour and rejects the 21st', () => {
    let now = 0
    const limiter = createRateLimiter({ max: 20, windowMs: HOUR, now: () => now })

    for (let attempt = 1; attempt <= 20; attempt += 1) {
      const decision = limiter.consume()
      expect(decision.allowed, `attempt ${attempt}`).toBe(true)
      now += 1000
    }

    const blocked = limiter.consume()
    expect(blocked.allowed).toBe(false)
    expect(blocked.remaining).toBe(0)
    expect(blocked.retryAfterMs).toBeGreaterThan(0)
  })

  it('frees slots as the window slides', () => {
    let now = 0
    const limiter = createRateLimiter({ max: 2, windowMs: HOUR, now: () => now })

    expect(limiter.consume().allowed).toBe(true)
    expect(limiter.consume().allowed).toBe(true)
    expect(limiter.consume().allowed).toBe(false)

    now += HOUR
    expect(limiter.consume().allowed).toBe(true)
  })

  it('reports the remaining budget and can be reset', () => {
    const limiter = createRateLimiter({ max: 3, windowMs: HOUR, now: () => 0 })

    expect(limiter.consume().remaining).toBe(2)
    limiter.reset()
    expect(limiter.size).toBe(0)
    expect(limiter.consume().remaining).toBe(2)
  })

  it('exposes the friendly pt-BR 429 message', () => {
    expect(CHAT_RATE_LIMIT_MESSAGE).toBe('Vamos respirar um pouco e conversamos mais em instantes 🙂')
  })
})

describe('rateLimitFromEnv', () => {
  it('defaults to 20 generations per hour', () => {
    expect(DEFAULT_CHAT_RATE_LIMIT_PER_HOUR).toBe(20)
    expect(rateLimitFromEnv({}).max).toBe(20)
    expect(rateLimitFromEnv({ CHAT_RATE_LIMIT_PER_HOUR: '' }).max).toBe(20)
    expect(rateLimitFromEnv({ CHAT_RATE_LIMIT_PER_HOUR: 'abc' }).max).toBe(20)
    expect(rateLimitFromEnv({ CHAT_RATE_LIMIT_PER_HOUR: '0' }).max).toBe(20)
  })

  it('honours a valid override', () => {
    expect(rateLimitFromEnv({ CHAT_RATE_LIMIT_PER_HOUR: '3' })).toEqual({ max: 3, windowMs: HOUR })
  })
})
