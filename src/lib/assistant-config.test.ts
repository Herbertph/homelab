import { describe, expect, it } from 'vitest'
import {
  DEFAULT_ASSISTANT_MODEL,
  MISSING_KEY_MESSAGE,
  RETRY_AFTER_MESSAGE,
  assistantConfig,
  assistantErrorCode,
  assistantErrorMessage,
  errorStatus,
} from './assistant-config'

describe('assistantConfig', () => {
  it('AC-4: returns null when the key is missing or blank', () => {
    expect(assistantConfig({})).toBeNull()
    expect(assistantConfig({ ANTHROPIC_API_KEY: '' })).toBeNull()
    expect(assistantConfig({ ANTHROPIC_API_KEY: '   ' })).toBeNull()
  })

  it('uses the Sonnet-class default model and trims the key', () => {
    expect(assistantConfig({ ANTHROPIC_API_KEY: '  sk-test  ' })).toEqual({
      apiKey: 'sk-test',
      model: DEFAULT_ASSISTANT_MODEL,
      baseUrl: undefined,
    })
  })

  it('honours ANTHROPIC_MODEL and ANTHROPIC_BASE_URL overrides', () => {
    expect(
      assistantConfig({
        ANTHROPIC_API_KEY: 'sk-test',
        ANTHROPIC_MODEL: 'claude-test',
        ANTHROPIC_BASE_URL: 'http://127.0.0.1:3900',
      }),
    ).toEqual({ apiKey: 'sk-test', model: 'claude-test', baseUrl: 'http://127.0.0.1:3900' })
  })

  it('never embeds a key in the user-facing missing-key copy', () => {
    expect(MISSING_KEY_MESSAGE).toContain('ANTHROPIC_API_KEY')
    expect(MISSING_KEY_MESSAGE).not.toContain('sk-')
  })
})

describe('assistantErrorMessage', () => {
  it('maps auth failures', () => {
    expect(assistantErrorMessage(401)).toContain('chave')
    expect(assistantErrorMessage(403)).toContain('chave')
  })

  it('maps rate limit and server failures', () => {
    expect(assistantErrorMessage(429)).toContain('Muitas solicitações')
    expect(assistantErrorMessage(500)).toContain('indisponível')
    expect(assistantErrorMessage(529)).toContain('indisponível')
  })

  it('falls back to a retryable message for network/unknown errors', () => {
    expect(assistantErrorMessage(undefined)).toBe(RETRY_AFTER_MESSAGE)
    expect(assistantErrorMessage(400)).toBe(RETRY_AFTER_MESSAGE)
  })
})

describe('errorStatus', () => {
  it('reads a numeric status and ignores anything else', () => {
    expect(errorStatus({ status: 429 })).toBe(429)
    expect(errorStatus({ status: '429' })).toBeUndefined()
    expect(errorStatus(new Error('boom'))).toBeUndefined()
    expect(errorStatus(null)).toBeUndefined()
  })
})

describe('assistantErrorCode', () => {
  it('treats auth failures as a configuration problem', () => {
    expect(assistantErrorCode(401)).toBe('auth_error')
    expect(assistantErrorCode(403)).toBe('auth_error')
    expect(assistantErrorCode(429)).toBe('api_error')
    expect(assistantErrorCode(undefined)).toBe('api_error')
  })
})
