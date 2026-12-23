import type { DB } from './client'
import { getCircleChatUnread } from './circle-chat'
import { getMyCircles, readFriendsChat, type CircleType, type MyCirclesResult } from './circles'
import { isUuid } from './mosques'

/** One row of the messages inbox: a circle's group chat or a private teacher–parent thread. */
export interface ChatConversation {
  kind: 'circle' | 'student'
  /** Circle id (group chat) or student id (private thread): the chat_reads key. */
  threadId: string
  circleId: string
  href: string
  /** Circle name, or the student's name for a private thread. */
  title: string
  /** Mosque (group chat) or circle name (private thread). */
  context: string | null
  circleType: CircleType
  /** A teaching circle's group chat: only teachers post, everyone reads. */
  announcements: boolean
  last: { body: string; authorName: string; mine: boolean; at: string } | null
  unread: number
}

const STAFF = new Set(['owner', 'teacher'])

/** Unread "message.new" notifications per student (the private-thread unread count). */
async function unreadThreadNotifications(db: DB): Promise<Map<string, number>> {
  const { data } = await db
    .from('notifications')
    .select('data')
    .eq('type', 'message.new')
    .is('read_at', null)
  const out = new Map<string, number>()
  for (const n of data ?? []) {
    const sid =
      n.data && typeof n.data === 'object' && !Array.isArray(n.data)
        ? (n.data as Record<string, unknown>).student_id
        : null
    if (typeof sid === 'string') out.set(sid, (out.get(sid) ?? 0) + 1)
  }
  return out
}

/**
 * Every conversation I'm part of, most recent first (conversations with no messages last):
 * - the group chat of each circle I'm in (friends circles only when chat is switched on);
 * - the private thread of each child I'm a guardian of (when the circle allows parent chat);
 * - as a teacher, each student thread that has messages.
 */
export async function listConversations(
  db: DB,
  userId: string,
  /** Pass it when the page already loaded it (saves the queries). */
  mine?: MyCirclesResult,
): Promise<ChatConversation[]> {
  if (!isUuid(userId)) return []
  const { teaching, children, member } = mine ?? (await getMyCircles(db, userId))

  const circles: Array<{ id: string; name: string; type: CircleType; mosqueName: string | null }> = [
    ...teaching,
    ...member,
  ]
    .filter((item) => item.circle.type === 'learning' || readFriendsChat(item.circle.settings))
    .map((item) => ({
      id: item.circle.id,
      name: item.circle.name,
      type: item.circle.type,
      mosqueName: item.mosqueName,
    }))
  // A parent's circles are listed under their children (not in `member`): add each one's
  // announcements once.
  for (const child of children) {
    if (circles.some((c) => c.id === child.circleId)) continue
    circles.push({ id: child.circleId, name: child.circleName, type: 'learning', mosqueName: child.mosqueName })
  }
  const staffCircles = teaching.filter(
    (item) => item.circle.type === 'learning' && STAFF.has(item.role),
  )
  const circleNameById = new Map([...teaching, ...member].map((i) => [i.circle.id, i.circle.name]))

  const { data: roster } = staffCircles.length
    ? await db
        .from('students')
        .select('id, display_name, circle_id')
        .in('circle_id', staffCircles.map((c) => c.circle.id))
    : { data: [] as Array<{ id: string; display_name: string; circle_id: string }> }

  const childThreads = children.filter((c) => c.parentChat)
  const threadStudentIds = Array.from(
    new Set([...(roster ?? []).map((s) => s.id), ...childThreads.map((c) => c.studentId)]),
  )

  const [latestPerCircle, threadMessages, circleUnread, threadUnread] = await Promise.all([
    Promise.all(
      circles.map((item) =>
        db
          .from('circle_messages')
          .select('body, author_id, created_at')
          .eq('circle_id', item.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle()
          .then(({ data }) => data),
      ),
    ),
    threadStudentIds.length
      ? db
          .from('student_messages')
          .select('student_id, body, author_id, created_at')
          .in('student_id', threadStudentIds)
          .order('created_at', { ascending: false })
          .limit(500)
          .then(({ data }) => data ?? [])
      : Promise.resolve([]),
    getCircleChatUnread(db),
    unreadThreadNotifications(db),
  ])

  const latestThread = new Map<string, { body: string; author_id: string; created_at: string }>()
  for (const m of threadMessages) if (!latestThread.has(m.student_id)) latestThread.set(m.student_id, m)

  const authorIds = Array.from(
    new Set([
      ...latestPerCircle.filter(Boolean).map((m) => m!.author_id),
      ...Array.from(latestThread.values()).map((m) => m.author_id),
    ]),
  )
  const { data: profiles } = authorIds.length
    ? await db.from('profiles').select('id, display_name').in('id', authorIds)
    : { data: [] as Array<{ id: string; display_name: string }> }
  const names = new Map((profiles ?? []).map((p) => [p.id, p.display_name]))

  const lastOf = (m: { body: string; author_id: string; created_at: string } | null | undefined) =>
    m
      ? {
          body: m.body,
          authorName: names.get(m.author_id) || 'Member',
          mine: m.author_id === userId,
          at: m.created_at,
        }
      : null

  const out: ChatConversation[] = circles.map((item, i) => ({
    kind: 'circle',
    threadId: item.id,
    circleId: item.id,
    href: `/circles/${item.id}/chat`,
    title: item.name,
    context: item.mosqueName,
    circleType: item.type,
    announcements: item.type === 'learning',
    last: lastOf(latestPerCircle[i]),
    unread: circleUnread.get(item.id) ?? 0,
  }))

  const seen = new Set<string>()
  for (const child of childThreads) {
    seen.add(child.studentId)
    out.push({
      kind: 'student',
      threadId: child.studentId,
      circleId: child.circleId,
      href: `/circles/${child.circleId}/students/${child.studentId}/chat`,
      title: child.studentName,
      context: child.circleName,
      circleType: 'learning',
      announcements: false,
      last: lastOf(latestThread.get(child.studentId)),
      unread: threadUnread.get(child.studentId) ?? 0,
    })
  }
  for (const s of roster ?? []) {
    if (seen.has(s.id) || !latestThread.has(s.id)) continue
    out.push({
      kind: 'student',
      threadId: s.id,
      circleId: s.circle_id,
      href: `/circles/${s.circle_id}/students/${s.id}/chat`,
      title: s.display_name,
      context: circleNameById.get(s.circle_id) ?? null,
      circleType: 'learning',
      announcements: false,
      last: lastOf(latestThread.get(s.id)),
      unread: threadUnread.get(s.id) ?? 0,
    })
  }

  return out.sort((a, b) => {
    if (a.last && b.last) return b.last.at.localeCompare(a.last.at)
    if (a.last) return -1
    if (b.last) return 1
    return a.title.localeCompare(b.title)
  })
}

/** Total unread for the Circles tab badge: group chats + private-thread notifications. */
export async function getChatUnreadTotal(db: DB, userId: string): Promise<number> {
  if (!isUuid(userId)) return 0
  const [circleUnread, { count }] = await Promise.all([
    getCircleChatUnread(db),
    db
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('type', 'message.new')
      .is('read_at', null),
  ])
  let total = count ?? 0
  for (const n of circleUnread.values()) total += n
  return total
}
