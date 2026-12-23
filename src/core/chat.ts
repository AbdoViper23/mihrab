/**
 * Pure chat helpers shared by the circle group chat and the teacher–parent thread:
 * bubble grouping, the "new messages" divider, inbox previews and unread badges.
 */

/** Messages from one sender less than this far apart read as one group (one name, one time). */
export const CHAT_GROUP_GAP_MS = 5 * 60 * 1000

export interface ChatGroupInput {
  id: string
  authorId: string
  createdAt: string
}

export interface ChatGroupFlags {
  /** First bubble of a sender's run: shows the sender's name (for others' messages). */
  firstOfGroup: boolean
  /** Last bubble of the run: shows the tail, the avatar and the time. */
  lastOfGroup: boolean
}

/**
 * Group flags for each message (same order). A run breaks on a new sender, a new day
 * (by `dayKeyOf`), or a gap longer than `gapMs`.
 */
export function groupChatMessages<T extends ChatGroupInput>(
  messages: readonly T[],
  dayKeyOf: (iso: string) => string,
  gapMs = CHAT_GROUP_GAP_MS,
): ChatGroupFlags[] {
  const sameRun = (a: T | undefined, b: T | undefined) =>
    Boolean(
      a &&
        b &&
        a.authorId === b.authorId &&
        dayKeyOf(a.createdAt) === dayKeyOf(b.createdAt) &&
        Math.abs(Date.parse(b.createdAt) - Date.parse(a.createdAt)) <= gapMs,
    )
  return messages.map((msg, i) => ({
    firstOfGroup: !sameRun(messages[i - 1], msg),
    lastOfGroup: !sameRun(msg, messages[i + 1]),
  }))
}

/** Split into consecutive days (for sticky day headers), keeping each message's index. */
export function splitByDay<T extends { createdAt: string }>(
  messages: readonly T[],
  dayKeyOf: (iso: string) => string,
): Array<{ key: string; first: T; items: Array<{ msg: T; index: number }> }> {
  const days: Array<{ key: string; first: T; items: Array<{ msg: T; index: number }> }> = []
  messages.forEach((msg, index) => {
    const key = dayKeyOf(msg.createdAt)
    const last = days[days.length - 1]
    if (last && last.key === key) last.items.push({ msg, index })
    else days.push({ key, first: msg, items: [{ msg, index }] })
  })
  return days
}

/**
 * Id of the first message someone else sent after `lastReadAt` (where the "New messages"
 * divider goes), or null when there is nothing new or no read pointer.
 */
export function firstUnreadId(
  messages: ReadonlyArray<ChatGroupInput>,
  lastReadAt: string | null,
  currentUserId: string,
): string | null {
  if (!lastReadAt) return null
  const since = Date.parse(lastReadAt)
  const hit = messages.find((m) => m.authorId !== currentUserId && Date.parse(m.createdAt) > since)
  return hit?.id ?? null
}

/** One-line preview for the inbox: whitespace collapsed, cut on a character boundary. */
export function messagePreview(body: string, max = 90): string {
  const flat = body.replace(/\s+/g, ' ').trim()
  const chars = Array.from(flat)
  return chars.length > max ? `${chars.slice(0, max - 1).join('').trimEnd()}…` : flat
}

/** Badge text: hidden at 0, capped at "99+". */
export function badgeCount(n: number): string | null {
  if (!Number.isFinite(n) || n <= 0) return null
  return n > 99 ? '99+' : String(Math.floor(n))
}
