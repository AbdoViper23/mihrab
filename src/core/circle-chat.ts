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

export interface CircleMessageItem extends CircleMessageRow {
  author_name: string
  reactions: CircleReactionSummary[]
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
  const authorIds = Array.from(new Set(ordered.map((m) => m.author_id)))

  const [{ data: profiles }, { data: reactionRows, error: reactErr }] = await Promise.all([
    db.from('profiles').select('id, display_name').in('id', authorIds),
    db
      .from('circle_message_reactions')
      .select('message_id, user_id, reaction')
      .in('message_id', messageIds),
  ])

  if (reactErr) {
    throw new Error(`Failed to load message reactions: ${reactErr.message}`)
  }

  const namesById = new Map((profiles ?? []).map((p) => [p.id, p.display_name]))
  const reactionsByMessage = new Map<string, Array<{ reaction: string; user_id: string }>>()

  for (const rx of reactionRows ?? []) {
    const list = reactionsByMessage.get(rx.message_id) ?? []
    list.push({ reaction: rx.reaction, user_id: rx.user_id })
    reactionsByMessage.set(rx.message_id, list)
  }

  return ordered.map((msg) => ({
    ...msg,
    author_name: namesById.get(msg.author_id) || 'Member',
    reactions: groupReactions(reactionsByMessage.get(msg.id) ?? [], opts.currentUserId),
  }))
}

export async function sendCircleMessage(
  db: DB,
  circleId: string,
  body: string,
): Promise<CircleMessageRow> {
  const { data, error } = await db
    .from('circle_messages')
    .insert({
      circle_id: circleId,
      body: body.trim(),
    })
    .select('*')
    .single()

  if (error) {
    throw new Error(`Failed to send circle message: ${error.message}`)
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
