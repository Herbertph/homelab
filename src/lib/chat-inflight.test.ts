import { afterEach, describe, expect, it } from 'vitest'
import { beginChatReply, endChatReply } from './chat-inflight'

const MINE = 'test-message-a'
const OTHER = 'test-message-b'

afterEach(() => {
  endChatReply(MINE)
  endChatReply(OTHER)
})

describe('chat retry in-flight guard (AC-7, #20)', () => {
  it('lets only one reply generation run per message at a time', () => {
    expect(beginChatReply(MINE)).toBe(true)
    expect(beginChatReply(MINE)).toBe(false)

    endChatReply(MINE)
    expect(beginChatReply(MINE)).toBe(true)
  })

  it('tracks different messages independently', () => {
    expect(beginChatReply(MINE)).toBe(true)
    expect(beginChatReply(OTHER)).toBe(true)

    endChatReply(MINE)
    expect(beginChatReply(MINE)).toBe(true)
    expect(beginChatReply(OTHER)).toBe(false)
  })
})
