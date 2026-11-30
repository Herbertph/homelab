// In-memory sliding-window rate limiter (FR-8/AC-10). No imports: pure and testable.

export interface RateLimitDecision {
  allowed: boolean
  remaining: number
  retryAfterMs: number
}

export interface RateLimiter {
  consume: () => RateLimitDecision
  reset: () => void
  readonly size: number
}

export const CHAT_RATE_LIMIT_MESSAGE = 'Vamos respirar um pouco e conversamos mais em instantes 🙂'

export interface RateLimiterOptions {
  max: number
  windowMs: number
  now?: () => number
}

export function createRateLimiter({ max, windowMs, now = Date.now }: RateLimiterOptions): RateLimiter {
  const hits: number[] = []
  const limit = Math.max(1, Math.floor(max))

  function prune(current: number) {
    while (hits.length > 0 && current - hits[0] >= windowMs) hits.shift()
  }

  return {
    consume(): RateLimitDecision {
      const current = now()
      prune(current)

      if (hits.length >= limit) {
        return { allowed: false, remaining: 0, retryAfterMs: windowMs - (current - hits[0]) }
      }

      hits.push(current)
      return { allowed: true, remaining: limit - hits.length, retryAfterMs: 0 }
    },
    reset() {
      hits.length = 0
    },
    get size() {
      return hits.length
    },
  }
}

export const DEFAULT_CHAT_RATE_LIMIT_PER_HOUR = 20

/** `CHAT_RATE_LIMIT_PER_HOUR` overrides the default (useful for tests and tuning). */
export function rateLimitFromEnv(
  env: Readonly<Record<string, string | undefined>> = process.env,
): { max: number; windowMs: number } {
  const parsed = Number(env.CHAT_RATE_LIMIT_PER_HOUR)
  const max = Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : DEFAULT_CHAT_RATE_LIMIT_PER_HOUR
  return { max, windowMs: 60 * 60 * 1000 }
}
