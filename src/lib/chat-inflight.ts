// Tracks retry generations in flight so concurrent retries for the same saved
// message cannot create duplicate assistant replies (#20). The guard lives on
// globalThis because Next route bundles (and dev hot reload) must share it.

const globalForChatInFlight = globalThis as unknown as { __chatRepliesInFlight?: Set<string> }

function repliesInFlight(): Set<string> {
  const current = globalForChatInFlight.__chatRepliesInFlight ?? new Set<string>()
  globalForChatInFlight.__chatRepliesInFlight = current
  return current
}

/** Returns false when another retry for the same message is already generating a reply. */
export function beginChatReply(messageId: string): boolean {
  const inFlight = repliesInFlight()
  if (inFlight.has(messageId)) return false
  inFlight.add(messageId)
  return true
}

/** Releases the message once the attempt finished, successfully or not. */
export function endChatReply(messageId: string): void {
  repliesInFlight().delete(messageId)
}
