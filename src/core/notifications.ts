import type { DB } from './client'
import type { Database } from './database.types'

export type NotificationRow = Database['public']['Tables']['notifications']['Row']

export interface NotificationDataFields {
  mosque_name?: string
  series_title?: string
  title?: string
  student_name?: string
}

export function extractNotificationData(data: NotificationRow['data'] | null): NotificationDataFields {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return {}
  }
  const obj = data as Record<string, unknown>
  return {
    mosque_name: typeof obj.mosque_name === 'string' ? obj.mosque_name : undefined,
    series_title: typeof obj.series_title === 'string' ? obj.series_title : undefined,
    title: typeof obj.title === 'string' ? obj.title : undefined,
    student_name: typeof obj.student_name === 'string' ? obj.student_name : undefined,
  }
}

export async function listNotifications(
  db: DB,
  opts: { limit?: number; before?: string } = {},
): Promise<NotificationRow[]> {
  let query = db
    .from('notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(opts.limit ?? 50)

  if (opts.before) {
    query = query.lt('created_at', opts.before)
  }

  const { data, error } = await query
  if (error) {
    throw new Error(`Failed to list notifications: ${error.message}`)
  }

  return data ?? []
}

export async function unreadCount(db: DB): Promise<number> {
  const { count, error } = await db
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .is('read_at', null)

  if (error) {
    throw new Error(`Failed to count unread notifications: ${error.message}`)
  }

  return count ?? 0
}

export async function markRead(db: DB, ids: number[] | 'all'): Promise<void> {
  const nowIso = new Date().toISOString()

  if (ids === 'all') {
    const { error } = await db
      .from('notifications')
      .update({ read_at: nowIso })
      .is('read_at', null)

    if (error) {
      throw new Error(`Failed to mark notifications read: ${error.message}`)
    }
    return
  }

  if (ids.length === 0) return

  const { error } = await db
    .from('notifications')
    .update({ read_at: nowIso })
    .in('id', ids)
    .is('read_at', null)

  if (error) {
    throw new Error(`Failed to mark notifications read: ${error.message}`)
  }
}

export interface NotificationDayGroup {
  dayKey: string
  items: NotificationRow[]
}

export function groupNotificationsByDay(items: NotificationRow[]): NotificationDayGroup[] {
  const groups = new Map<string, NotificationRow[]>()

  for (const item of items) {
    const dayKey = item.created_at.slice(0, 10)
    const list = groups.get(dayKey) ?? []
    list.push(item)
    groups.set(dayKey, list)
  }

  return Array.from(groups.entries()).map(([dayKey, groupItems]) => ({
    dayKey,
    items: groupItems,
  }))
}
