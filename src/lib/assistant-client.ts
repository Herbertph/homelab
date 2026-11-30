// Server-only Anthropic client for the couple assistant. Never log request/response
// objects here: they can carry the API key headers and the couples' conversation.

import Anthropic from '@anthropic-ai/sdk'
import type { AssistantConfig } from './assistant-config'
import { ASSISTANT_SYSTEM_PROMPT } from './assistant-prompt'
import { buildAnthropicMessages, trimAssistantReply, type ChatMessageLike } from './chat'

export const ASSISTANT_MAX_TOKENS = 700

let cache: { signature: string; client: Anthropic } | null = null

function clientFor(config: AssistantConfig): Anthropic {
  const signature = `${config.apiKey}:${config.baseUrl ?? ''}`
  if (cache?.signature !== signature) {
    cache = {
      signature,
      // No automatic retries: the UI offers an explicit "Tentar novamente".
      client: new Anthropic({
        apiKey: config.apiKey,
        baseURL: config.baseUrl,
        maxRetries: 0,
      }),
    }
  }
  return cache.client
}

export async function generateAssistantReply(
  config: AssistantConfig,
  history: ChatMessageLike[],
): Promise<string> {
  const response = await clientFor(config).messages.create({
    model: config.model,
    max_tokens: ASSISTANT_MAX_TOKENS,
    system: ASSISTANT_SYSTEM_PROMPT,
    messages: buildAnthropicMessages(history),
  })

  const text = response.content
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('\n')
    .trim()

  return trimAssistantReply(
    text || 'Não consegui pensar em uma resposta agora. Podemos tentar de novo?',
  )
}
