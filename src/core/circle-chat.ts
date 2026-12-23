import type { DB } from './client'
import type { Database } from './database.types'
import { isUuid } from './mosques'
import { ALLOWED_REACTIONS, type CircleReaction } from './schemas/circle-chat'

export type CircleMessageRow = Database['public']['Tables']['circle_messages']['Row']
export type CircleMessageReactionRow =
  Database['public']['Tables']['circle_message_reactions']['Row']

export interface CircleReactionSummary {
  reaction: CircleReaction
  count: number
  reactedByMe: boolean
}

/** The message a reply quotes (null when it was deleted or isn't loaded). */
export interface CircleMessageQuote {
  id: string
  author_id: string
  author_name: string
  body: string
}

export interface CircleMessageItem extends CircleMessageRow {
  author_name: string
  reactions: CircleReactionSummary[]
  reply: CircleMessageQuote | null
}

/**
 * Postgres/PostgREST errors for a column or function that doesn't exist yet. Chat features
 * added by a later migration (read pointers, reply quotes) fall back quietly until it runs.
 */
export function isMissingSchemaError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false
  return (
    error.code === '42703' || // undefined_column
    error.code === '42P01' || // undefined_table
    error.code === '42883' || // undefined_function
    error.code === 'PGRST202' || // function not in the schema cache
    error.code === 'PGRST204' || // column not in the schema cache
    error.code === 'PGRST205' // table not in the schema cache
  )
}

export function groupReactions(
  rows: ReadonlyArray<{ reaction: string; user_id: string }>,
  currentUserId?: string,
): CircleReactionSummary[] {
  const counts = new Map<CircleReaction, number>()
  const mine = new Set<CircleReaction>()

  for (const row of rows) {
    if ((ALLOWED_REACTIONS as readonly string[]).includes(row.reaction)) {
      const r = row.reaction as CircleReaction
      counts.set(r, (counts.get(r) ?? 0) + 1)
      if (currentUserId && row.user_id === currentUserId) {
        mine.add(r)
      }
    }
  }

  return ALLOWED_REACTIONS.map((reaction) => ({
    reaction,
    count: counts.get(reaction) ?? 0,
    reactedByMe: mine.has(reaction),
  }))
}

export async function listCircleMessages(
  db: DB,
  circleId: string,
  opts: { limit?: number; currentUserId?: string } = {},
): Promise<CircleMessageItem[]> {
  if (!isUuid(circleId)) return []

  const limit = Math.max(1, Math.min(200, opts.limit ?? 50))
  const { data: rows, error } = await db
    .from('circle_messages')
    .select('*')
    .eq('circle_id', circleId)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) {
    throw new Error(`Failed to list circle messages: ${error.message}`)
  }

  if (!rows || rows.length === 0) return []

  // Reverse so newest messages appear at the bottom (oldest-to-newest)
  const ordered = [...rows].reverse()
  const messageIds = ordered.map((m) => m.id)
  const byId = new Map(ordered.map((m) => [m.id, m]))
  // Quoted messages older than this page: fetch them too (RLS keeps them to this circle).
  const missingQuoteIds = Array.from(
    new Set(ordered.map((m) => m.reply_to ?? null).filter((id): id is string => Boolean(id) && !byId.has(id!))),
  )

  const [{ data: quoted }, { data: reactionRows, error: reactErr }] = await Promise.all([
    missingQuoteIds.length
      ? db.from('circle_messages').select('*').in('id', missingQuoteIds)
      : Promise.resolve({ data: [] as CircleMessageRow[] }),
    db
      .from('circle_message_reactions')
      .select('message_id, user_id, reaction')
      .in('message_id', messageIds),
  ])

  if (reactErr) {
    throw new Error(`Failed to load message reactions: ${reactErr.message}`)
  }

  for (const q of quoted ?? []) byId.set(q.id, q)
  const authorIds = Array.from(new Set(Array.from(byId.values()).map((m) => m.author_id)))
  const { data: profiles } = await db.from('profiles').select('id, display_name').in('id', authorIds)

  const namesById = new Map((profiles ?? []).map((p) => [p.id, p.display_name]))
  const reactionsByMessage = new Map<string, Array<{ reaction: string; user_id: string }>>()

  for (const rx of reactionRows ?? []) {
    const list = reactionsByMessage.get(rx.message_id) ?? []
    list.push({ reaction: rx.reaction, user_id: rx.user_id })
    reactionsByMessage.set(rx.message_id, list)
  }

  return ordered.map((msg) => {
    const q = msg.reply_to ? byId.get(msg.reply_to) : undefined
    return {
      ...msg,
      reply_to: msg.reply_to ?? null,
      author_name: namesById.get(msg.author_id) || 'Member',
      reactions: groupReactions(reactionsByMessage.get(msg.id) ?? [], opts.currentUserId),
      reply: q
        ? { id: q.id, author_id: q.author_id, author_name: namesById.get(q.author_id) || 'Member', body: q.body }
        : null,
    }
  })
}

/**
 * Send a group message. The client picks the id, so its optimistic bubble, this insert and
 * the Realtime event are the same message (no duplicates, safe to retry).
 */
export async function sendCircleMessage(
  db: DB,
  circleId: string,
  body: string,
  opts: { id?: string; replyTo?: string | null } = {},
): Promise<CircleMessageRow> {
  const row = {
    circle_id: circleId,
    body: body.trim(),
    ...(opts.id ? { id: opts.id } : {}),
    ...(opts.replyTo ? { reply_to: opts.replyTo } : {}),
  }
  let { data, error } = await db.from('circle_messages').insert(row).select('*').single()

  // Before the reply-quotes migration: send the text without the quote.
  if (error && opts.replyTo && isMissingSchemaError(error)) {
    const plain = { ...row } as typeof row & { reply_to?: string }
    delete plain.reply_to
    ;({ data, error } = await db.from('circle_messages').insert(plain).select('*').single())
  }

  // A retry of a message that already went through: return the stored one.
  if (error?.code === '23505' && opts.id) {
    const existing = await db.from('circle_messages').select('*').eq('id', opts.id).maybeSingle()
    if (existing.data) return existing.data
  }

  if (error || !data) {
    throw new Error(`Failed to send circle message: ${error?.message ?? 'no row'}`)
  }

  return data
}

export async function deleteCircleMessage(db: DB, messageId: string): Promise<void> {
  const { error } = await db.from('circle_messages').delete().eq('id', messageId)

  if (error) {
    throw new Error(`Failed to delete circle message: ${error.message}`)
  }
}

export async function toggleCircleReaction(
  db: DB,
  messageId: string,
  userId: string,
  reaction: CircleReaction,
): Promise<{ active: boolean }> {
  const { data: existing, error: findErr } = await db
    .from('circle_message_reactions')
    .select('message_id')
    .eq('message_id', messageId)
    .eq('user_id', userId)
    .eq('reaction', reaction)
    .maybeSingle()

  if (findErr) {
    throw new Error(`Failed to check reaction: ${findErr.message}`)
  }

  if (existing) {
    const { error: delErr } = await db
      .from('circle_message_reactions')
      .delete()
      .eq('message_id', messageId)
      .eq('user_id', userId)
      .eq('reaction', reaction)

    if (delErr) {
      throw new Error(`Failed to remove reaction: ${delErr.message}`)
    }
    return { active: false }
  }

  const { error: insErr } = await db.from('circle_message_reactions').insert({
    message_id: messageId,
    user_id: userId,
    reaction,
  })

  if (insErr) {
    throw new Error(`Failed to add reaction: ${insErr.message}`)
  }
  return { active: true }
}

// ---------------------------------------------------------------------------------------------
// Read pointers (chat_reads). Every call fails soft: before the migration there are simply no
// unread counts and no "new messages" divider.
// ---------------------------------------------------------------------------------------------

/** Mark a conversation (circle id or student id) read up to now. */
export async function markChatRead(db: DB, threadId: string): Promise<void> {
  if (!isUuid(threadId)) return
  await db.rpc('mark_chat_read', { p_thread: threadId }).then(
    () => undefined,
    () => undefined,
  )
}

/** When I last read this conversation, or null (never opened, or no read pointers yet). */
export async function getChatReadPointer(db: DB, threadId: string): Promise<string | null> {
  if (!isUuid(threadId)) return null
  const { data, error } = await db
    .from('chat_reads')
    .select('last_read_at')
    .eq('thread_id', threadId)
    .maybeSingle()
  if (error) return null
  return data?.last_read_at ?? null
}

/** Unread group-chat messages per circle I belong to (empty map before the migration). */
export async function getCircleChatUnread(db: DB): Promise<Map<string, number>> {
  const { data, error } = await db.rpc('circle_chat_unread')
  if (error || !Array.isArray(data)) return new Map()
  return new Map(data.map((r) => [r.circle_id, r.unread]))
}
