// Server-only configuration helpers for the couple assistant.
// The API key is read from the process environment and never leaves this module's values:
// it is not logged, stored in the database or returned to the browser.

export const DEFAULT_ASSISTANT_MODEL = 'claude-sonnet-4-5'

export interface AssistantConfig {
  apiKey: string
  model: string
  baseUrl?: string
}

type EnvLike = Readonly<Record<string, string | undefined>>

/** Returns null when no key is configured (the app then runs in "missing key" mode). */
export function assistantConfig(env: EnvLike = process.env): AssistantConfig | null {
  const apiKey = env.ANTHROPIC_API_KEY?.trim()
  if (!apiKey) return null

  return {
    apiKey,
    model: env.ANTHROPIC_MODEL?.trim() || DEFAULT_ASSISTANT_MODEL,
    baseUrl: env.ANTHROPIC_BASE_URL?.trim() || undefined,
  }
}

export const MISSING_KEY_MESSAGE =
  'O assistente ainda não está configurado no servidor. Adicione ANTHROPIC_API_KEY ao .env e reinicie o container.'

export const RETRY_AFTER_MESSAGE =
  'Não conseguimos gerar uma resposta agora. Tente novamente em instantes.'

/** Maps an Anthropic/network failure to friendly pt-BR copy (FR-7). */
export function assistantErrorMessage(status?: number): string {
  if (status === 401 || status === 403) {
    return 'A chave da Anthropic não foi aceita. Confira a configuração no servidor.'
  }
  if (status === 429) {
    return 'Muitas solicitações ao assistente agora. Tente novamente em instantes.'
  }
  if (typeof status === 'number' && status >= 500) {
    return 'O assistente está indisponível agora. Tente novamente em instantes.'
  }
  return RETRY_AFTER_MESSAGE
}

/** Reads the HTTP status an SDK error carries, without touching its message (no key leakage). */
export function errorStatus(error: unknown): number | undefined {
  const status = (error as { status?: unknown } | null)?.status
  return typeof status === 'number' ? status : undefined
}

/** Auth failures put the UI in the same "configure the key" state as a missing key (FR-6). */
export function assistantErrorCode(status?: number): 'auth_error' | 'api_error' {
  return status === 401 || status === 403 ? 'auth_error' : 'api_error'
}
