// Single in-memory limiter shared by the chat routes: 20 assistant generations per hour
// by default (FR-8). It resets when the server restarts, which is fine for a household.
// The instance lives on globalThis so every route bundle (and dev hot reload) shares it.

import { createRateLimiter, rateLimitFromEnv, type RateLimiter } from './rate-limit'

const globalForRateLimit = globalThis as unknown as { __chatRateLimiter?: RateLimiter }

function createChatRateLimiter(): RateLimiter {
  const { max, windowMs } = rateLimitFromEnv()
  return createRateLimiter({ max, windowMs })
}

export const chatRateLimiter: RateLimiter =
  globalForRateLimit.__chatRateLimiter ?? createChatRateLimiter()

globalForRateLimit.__chatRateLimiter = chatRateLimiter
