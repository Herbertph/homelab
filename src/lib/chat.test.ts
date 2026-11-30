import { describe, expect, it } from 'vitest'
import {
  buildAnthropicMessages,
  pendingReplyIds,
  shouldTriggerReply,
  trimAssistantReply,
  validateChatInput,
  type ChatMessageLike,
} from './chat'

function message(author: ChatMessageLike['author'], content: string, index: number): ChatMessageLike {
  return { id: `m-${index}`, author, content, createdAt: new Date(2026, 10, 29, 12, index).toISOString() }
}

describe('validateChatInput', () => {
  it('accepts a normal message and trims it', () => {
    expect(validateChatInput({ content: '  Hoje foi difícil  ' })).toEqual({
      ok: true,
      content: 'Hoje foi difícil',
    })
  })

  it('AC-3: rejects blank and whitespace-only content', () => {
    for (const content of ['', '   ', '\n\t ']) {
      const result = validateChatInput({ content })
      expect(result.ok, `"${content}" should be rejected`).toBe(false)
      if (result.ok) continue
      expect(result.errors.content).toBeTruthy()
    }
  })

  it('AC-3: rejects more than 2000 characters and accepts exactly 2000', () => {
    const tooLong = validateChatInput({ content: 'a'.repeat(2001) })
    expect(tooLong.ok).toBe(false)
    if (!tooLong.ok) expect(tooLong.errors.content).toContain('2000')

    expect(validateChatInput({ content: 'a'.repeat(2000) }).ok).toBe(true)
  })

  it('rejects non-string content', () => {
    expect(validateChatInput({ content: 42 }).ok).toBe(false)
    expect(validateChatInput(null).ok).toBe(false)
  })
})

describe('shouldTriggerReply', () => {
  it('only human messages trigger a reply', () => {
    expect(shouldTriggerReply('HERBERT')).toBe(true)
    expect(shouldTriggerReply('JESSIKA')).toBe(true)
    expect(shouldTriggerReply('ASSISTANT')).toBe(false)
  })
})

describe('buildAnthropicMessages', () => {
  it('AC-6: keeps only the last 30 messages, oldest first', () => {
    const history = Array.from({ length: 40 }, (_, index) =>
      message(index % 2 === 0 ? 'HERBERT' : 'ASSISTANT', `mensagem ${index + 1}`, index),
    )

    const built = buildAnthropicMessages(history)

    expect(built).toHaveLength(30)
    expect(built[0].content).toBe('mensagem 11')
    expect(built[29].content).toBe('mensagem 40')
  })

  it('maps both residents to the user role and the assistant to assistant', () => {
    const built = buildAnthropicMessages([
      message('HERBERT', 'oi', 0),
      message('JESSIKA', 'oi, amor', 1),
      message('ASSISTANT', 'Como vocês estão?', 2),
    ])

    expect(built).toEqual([
      { role: 'user', content: 'oi' },
      { role: 'user', content: 'oi, amor' },
      { role: 'assistant', content: 'Como vocês estão?' },
    ])
  })

  it('honours a custom limit and returns an empty list for empty history', () => {
    const history = Array.from({ length: 5 }, (_, index) => message('HERBERT', `m${index}`, index))

    expect(buildAnthropicMessages(history, 2).map((item) => item.content)).toEqual(['m3', 'm4'])
    expect(buildAnthropicMessages([])).toEqual([])
  })

  it('skips blank messages', () => {
    const built = buildAnthropicMessages([
      message('HERBERT', 'oi', 0),
      message('JESSIKA', '   ', 1),
      message('ASSISTANT', 'olá', 2),
    ])

    expect(built).toHaveLength(2)
  })
})

describe('trimAssistantReply', () => {
  it('keeps short replies untouched', () => {
    expect(trimAssistantReply('  Uma sugestão curta.  ')).toBe('Uma sugestão curta.')
  })

  it('AC-8: caps long replies at 4000 characters with an ellipsis', () => {
    const long = 'palavra '.repeat(700)
    const trimmed = trimAssistantReply(long)

    expect(trimmed.length).toBeLessThanOrEqual(4000)
    expect(trimmed.endsWith('…')).toBe(true)
  })

  it('cuts on a word boundary when one is near the limit', () => {
    const text = 'palavras '.repeat(450) // 4050 characters
    const trimmed = trimAssistantReply(text)

    expect(trimmed.length).toBeLessThanOrEqual(4000)
    expect(trimmed.endsWith('palavras…')).toBe(true)
  })
})

describe('pendingReplyIds (#21)', () => {
  it('returns nothing for an empty thread or a thread ending with a reply', () => {
    expect(pendingReplyIds([])).toEqual([])
    expect(
      pendingReplyIds([
        { id: 'u1', author: 'HERBERT', content: 'oi' },
        { id: 'a1', author: 'ASSISTANT', content: 'ol�' },
      ]),
    ).toEqual([])
  })

  it('flags a user message that never got a reply (reload/restart case)', () => {
    expect(pendingReplyIds([{ id: 'u1', author: 'HERBERT', content: 'oi' }])).toEqual(['u1'])
    expect(
      pendingReplyIds([
        { id: 'a1', author: 'ASSISTANT', content: 'ol�' },
        { id: 'u2', author: 'JESSIKA', content: 'oi de novo' },
      ]),
    ).toEqual(['u2'])
  })

  it('flags consecutive user messages after the last reply', () => {
    expect(
      pendingReplyIds([
        { id: 'a1', author: 'ASSISTANT', content: 'ol�' },
        { id: 'u2', author: 'HERBERT', content: 'primeira' },
        { id: 'u3', author: 'JESSIKA', content: 'segunda' },
      ]),
    ).toEqual(['u2', 'u3'])
  })

  it('follows the thread rule: a later reply clears earlier user messages', () => {
    expect(
      pendingReplyIds([
        { id: 'u1', author: 'HERBERT', content: 'primeira' },
        { id: 'u2', author: 'JESSIKA', content: 'segunda' },
        { id: 'a2', author: 'ASSISTANT', content: 'resposta' },
      ]),
    ).toEqual([])
  })

  it('ignores assistant-only threads and messages without an id', () => {
    expect(pendingReplyIds([{ author: 'ASSISTANT', content: 'sozinho' }])).toEqual([])
    expect(pendingReplyIds([{ author: 'HERBERT', content: 'sem id' }])).toEqual([])
  })
})
