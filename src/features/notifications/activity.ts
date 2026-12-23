// Activity rows (concept D). Core-style module: `db` first, no Next.js imports, so the read
// can move to src/core/notifications.ts later without changes.
import type { DB } from '@/core/client'
import { extractNotificationData, type NotificationRow } from '@/core/notifications'
import { getLessonFilePublicUrl } from '@/core/lessons'

/**
 * Facts the notification payloads don't carry: the recording's link (for its thumbnail) and
 * mosque, whether a post is an event, and who acted (teacher names for progress/messages).
 */
export interface ActivityContext {
  recordings: Record<string, { url: string | null; mosqueName: string | null }>
  postKinds: Record<string, 'announcement' | 'event'>
  actors: Record<string, string>
}

export const EMPTY_ACTIVITY_CONTEXT: ActivityContext = { recordings: {}, postKinds: {}, actors: {} }

export type ActivityKind =
  | 'recording'
  | 'event'
  | 'announcement'
  | 'lesson'
  | 'progress'
  | 'message'
  | 'other'

/** i18n key under `notifications.rows` plus its values; `actor` is rendered bold. */
export interface ActivityItem {
  id: number
  kind: ActivityKind
  messageKey: string
  values: Record<string, string>
  /** Name for the small monogram avatar (mosque, teacher or student). */
  avatarName: string
  /** Extra line under the text (message excerpt, progress note). */
  preview: string | null
  /** Recording link for the trailing thumbnail. */
  mediaUrl: string | null
  href: string | null
  createdAt: string
  unread: boolean
}

function str(data: NotificationRow['data'], key: string): string | null {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null
  const value = (data as Record<string, unknown>)[key]
  return typeof value === 'string' && value.trim() ? value : null
}

function nonEmpty(value: string | null | undefined): string | null {
  return value && value.trim() ? value.trim() : null
}

/** Maps a notification row (plus optional context) to what the Activity list renders. */
export function toActivityItem(
  row: NotificationRow,
  ctx: ActivityContext = EMPTY_ACTIVITY_CONTEXT,
): ActivityItem {
  const data = extractNotificationData(row.data)
  const base = {
    id: row.id,
    href: row.link,
    createdAt: row.created_at,
    unread: !row.read_at,
    preview: null,
    mediaUrl: null,
  }
  const actorName = row.actor_id ? nonEmpty(ctx.actors[row.actor_id]) : null

  switch (row.type) {
    case 'lesson.new': {
      const title = data.title ?? row.body
      if (data.mosque_name && title) {
        return {
          ...base,
          kind: 'lesson',
          messageKey: 'rows.lesson',
          values: { actor: data.mosque_name, title },
          avatarName: data.mosque_name,
        }
      }
      break
    }
    case 'post.new': {
      if (data.mosque_name && data.title) {
        const postId = str(row.data, 'post_id')
        const kind = postId && ctx.postKinds[postId] === 'event' ? 'event' : 'announcement'
        return {
          ...base,
          kind,
          messageKey: kind === 'event' ? 'rows.event' : 'rows.announcement',
          values: { actor: data.mosque_name, title: data.title },
          avatarName: data.mosque_name,
        }
      }
      break
    }
    case 'recording.new': {
      const resourceId = str(row.data, 'resource_id')
      const recording = resourceId ? ctx.recordings[resourceId] : undefined
      const title = data.title ?? row.body ?? data.series_title
      const mediaUrl = recording?.url ?? null
      if (recording?.mosqueName && title) {
        return {
          ...base,
          kind: 'recording',
          messageKey: 'rows.recording',
          values: { actor: recording.mosqueName, title },
          avatarName: recording.mosqueName,
          mediaUrl,
        }
      }
      if (data.series_title && title) {
        return {
          ...base,
          kind: 'recording',
          messageKey: 'rows.recordingInSeries',
          values: { actor: data.series_title, title },
          avatarName: data.series_title,
          mediaUrl,
        }
      }
      break
    }
    case 'progress.new':
    case 'message.new': {
      if (data.student_name) {
        const kind = row.type === 'progress.new' ? 'progress' : 'message'
        const preview = nonEmpty(row.body)
        if (actorName) {
          return {
            ...base,
            kind,
            messageKey: `rows.${kind}`,
            values: { actor: actorName, student: data.student_name },
            avatarName: actorName,
            preview,
          }
        }
        return {
          ...base,
          kind,
          messageKey: `rows.${kind}NoActor`,
          values: { actor: data.student_name },
          avatarName: data.student_name,
          preview,
        }
      }
      break
    }
  }

  // Unknown type or a payload without the fields above: the English title from the trigger.
  return {
    ...base,
    kind: 'other',
    messageKey: 'rows.other',
    values: { text: row.title },
    avatarName: row.title,
    preview: nonEmpty(row.body),
  }
}

/**
 * One batch of reads for the rows on screen (≤ 3 parallel queries, only those needed).
 * Failures degrade to the payload-only text instead of failing the page.
 */
export async function getActivityContext(
  db: DB,
  rows: NotificationRow[],
): Promise<ActivityContext> {
  const resourceIds = new Set<string>()
  const postIds = new Set<string>()
  const actorIds = new Set<string>()

  for (const row of rows) {
    if (row.type === 'recording.new') {
      const id = str(row.data, 'resource_id')
      if (id) resourceIds.add(id)
    } else if (row.type === 'post.new') {
      const id = str(row.data, 'post_id')
      if (id) postIds.add(id)
    } else if ((row.type === 'progress.new' || row.type === 'message.new') && row.actor_id) {
      actorIds.add(row.actor_id)
    }
  }

  const [recordings, postKinds, actors] = await Promise.all([
    resourceIds.size === 0
      ? Promise.resolve({})
      : db
          .from('resources')
          .select('id, url, storage_path, series:lesson_series(mosque:mosques(name))')
          .in('id', [...resourceIds])
          .then(({ data, error }) => {
            if (error || !data) return {}
            const out: ActivityContext['recordings'] = {}
            for (const r of data) {
              const series = r.series as { mosque: { name: string } | null } | null
              // Uploaded audio: the public storage URL, so the row shows the audio tile.
              const url = r.url ?? (r.storage_path ? getLessonFilePublicUrl(db, r.storage_path) : null)
              out[r.id] = { url, mosqueName: series?.mosque?.name ?? null }
            }
            return out
          }),
    postIds.size === 0
      ? Promise.resolve({})
      : db
          .from('posts')
          .select('id, kind')
          .in('id', [...postIds])
          .then(({ data, error }) => {
            if (error || !data) return {}
            const out: ActivityContext['postKinds'] = {}
            for (const p of data) out[p.id] = p.kind === 'event' ? 'event' : 'announcement'
            return out
          }),
    actorIds.size === 0
      ? Promise.resolve({})
      : db
          .from('profiles')
          .select('id, display_name')
          .in('id', [...actorIds])
          .then(({ data, error }) => {
            if (error || !data) return {}
            const out: ActivityContext['actors'] = {}
            for (const p of data) if (p.display_name.trim()) out[p.id] = p.display_name.trim()
            return out
          }),
  ])

  return { recordings, postKinds, actors }
}

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** Short "time ago" (Intl.RelativeTimeFormat, narrow): "now", "5m ago", "yesterday", "3d ago". */
export function formatTimeAgo(iso: string, now: Date, locale: string): string {
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return ''
  const diff = Math.max(0, now.getTime() - then)
  const rtf = new Intl.RelativeTimeFormat(locale, { style: 'narrow', numeric: 'auto' })
  if (diff < MINUTE) return rtf.format(0, 'second')
  if (diff < HOUR) return rtf.format(-Math.floor(diff / MINUTE), 'minute')
  if (diff < DAY) return rtf.format(-Math.floor(diff / HOUR), 'hour')
  if (diff < 7 * DAY) return rtf.format(-Math.floor(diff / DAY), 'day')
  if (diff < 35 * DAY) return rtf.format(-Math.floor(diff / (7 * DAY)), 'week')
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(new Date(then))
}
