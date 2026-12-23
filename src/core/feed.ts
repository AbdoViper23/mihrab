import type { DB } from './client'
import type { Database } from './database.types'
import { getLessonFilePublicUrl, youtubeThumbnail } from './lessons'

export { youtubeThumbnail }

type MosqueStatus = Database['public']['Enums']['mosque_status']
type LessonTopic = Database['public']['Enums']['lesson_topic']

/** Mosques whose content shows in "For you": claimed or verified, not OSM-only imports. */
const LIVE_STATUSES: MosqueStatus[] = ['claimed', 'verified']

export interface FeedMosque {
  id: string
  slug: string
  name: string
  city: string | null
  status: string
  /** IANA zone of the mosque — event and lesson times are shown in it. */
  timezone: string
}

export interface FeedSeries {
  id: string
  recurrence: 'weekly' | 'once'
  days_of_week: number[]
  start_time: string
  starts_on: string | null
  ends_on: string | null
  timezone: string
  /** Always filled by getFeed; optional so hand-built items stay valid. */
  duration_minutes?: number
}

/**
 * One card in the home feed.
 * - recording: `title` = recording title, `body` = the series it belongs to, `mediaUrl` = link.
 * - lesson: a newly added lesson series, with `series` for its schedule.
 * - event / announcement: a mosque post; events carry `startsAt` (and `endsAt`).
 */
export type FeedItem = {
  kind: 'recording' | 'lesson' | 'event' | 'announcement'
  id: string
  createdAt: string
  mosque: FeedMosque
  title: string
  body: string | null
  href: string
  topic?: string
  teacher?: string | null
  mediaUrl?: string | null
  startsAt?: string | null
  endsAt?: string | null
  /** Series id for recordings (their lesson page). */
  seriesId?: string
  series?: FeedSeries
}

export interface StoryMosque {
  id: string
  slug: string
  name: string
  city: string | null
  status: string
  /** Posted a lesson, event/announcement or recording in the last 7 days. */
  fresh: boolean
}

/** Merges feed groups newest first (stable), drops `kind:id` duplicates, keeps `limit` items. */
export function mergeFeed(groups: FeedItem[][], limit: number): FeedItem[] {
  const seen = new Set<string>()
  const all: Array<{ item: FeedItem; order: number; time: number }> = []
  let order = 0
  for (const group of groups) {
    for (const item of group) {
      const key = `${item.kind}:${item.id}`
      if (seen.has(key)) continue
      seen.add(key)
      const time = Date.parse(item.createdAt)
      all.push({ item, order: order++, time: Number.isNaN(time) ? 0 : time })
    }
  }
  all.sort((a, b) => b.time - a.time || a.order - b.order)
  return all.slice(0, Math.max(0, limit)).map((entry) => entry.item)
}

interface JoinedMosque {
  id: string
  slug: string
  name: string
  city: string | null
  status: MosqueStatus
  timezone: string
}

interface RecordingRow {
  id: string
  title: string
  url: string | null
  storage_path: string | null
  created_at: string
  series_id: string
  lesson_series: {
    id: string
    title: string
    topic: LessonTopic
    teacher_name: string
    mosque_id: string
    mosques: JoinedMosque | null
  } | null
}

interface SeriesRow {
  id: string
  title: string
  description: string | null
  teacher_name: string
  topic: LessonTopic
  recurrence: 'weekly' | 'once'
  days_of_week: number[]
  start_time: string
  duration_minutes: number
  starts_on: string | null
  ends_on: string | null
  created_at: string
  mosques: JoinedMosque | null
}

interface PostJoinedRow {
  id: string
  kind: 'announcement' | 'event'
  title: string
  body: string | null
  starts_at: string | null
  ends_at: string | null
  created_at: string
  mosques: JoinedMosque | null
}

const MOSQUE_COLUMNS = 'id, slug, name, city, status, timezone'

function toFeedMosque(m: JoinedMosque): FeedMosque {
  return { id: m.id, slug: m.slug, name: m.name, city: m.city, status: m.status, timezone: m.timezone }
}

/**
 * Latest recordings, new lesson series and posts, merged newest first.
 * `mosqueIds` = the followed mosques ("Following"); `null` = all claimed/verified
 * mosques ("For you"). Three parallel queries; RLS decides what the caller sees.
 */
export async function getFeed(
  db: DB,
  opts: { mosqueIds: string[] | null; limit?: number },
): Promise<FeedItem[]> {
  const limit = opts.limit ?? 30
  const ids = opts.mosqueIds
  if (ids && ids.length === 0) return []

  let recordings = db
    .from('resources')
    .select(
      `id, title, url, storage_path, created_at, series_id, lesson_series!inner(id, title, topic, teacher_name, mosque_id, mosques!inner(${MOSQUE_COLUMNS}))`,
    )
    .eq('kind', 'recording')
    .order('created_at', { ascending: false })
    .limit(limit)

  let series = db
    .from('lesson_series')
    .select(
      `id, title, description, teacher_name, topic, recurrence, days_of_week, start_time, duration_minutes, starts_on, ends_on, created_at, mosques!inner(${MOSQUE_COLUMNS})`,
    )
    .eq('is_active', true)
    .order('created_at', { ascending: false })
    .limit(limit)

  let posts = db
    .from('posts')
    .select(`id, kind, title, body, starts_at, ends_at, created_at, mosques!inner(${MOSQUE_COLUMNS})`)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (ids) {
    recordings = recordings.in('lesson_series.mosque_id', ids)
    series = series.in('mosque_id', ids)
    posts = posts.in('mosque_id', ids)
  } else {
    recordings = recordings.in('lesson_series.mosques.status', LIVE_STATUSES)
    series = series.in('mosques.status', LIVE_STATUSES)
    posts = posts.in('mosques.status', LIVE_STATUSES)
  }

  const [recRes, seriesRes, postRes] = await Promise.all([recordings, series, posts])
  if (recRes.error) throw new Error(`Failed to load feed recordings: ${recRes.error.message}`)
  if (seriesRes.error) throw new Error(`Failed to load feed lessons: ${seriesRes.error.message}`)
  if (postRes.error) throw new Error(`Failed to load feed posts: ${postRes.error.message}`)

  const recordingItems: FeedItem[] = []
  for (const row of (recRes.data ?? []) as unknown as RecordingRow[]) {
    const s = row.lesson_series
    const m = s?.mosques
    if (!s || !m) continue
    recordingItems.push({
      kind: 'recording',
      id: row.id,
      createdAt: row.created_at,
      mosque: toFeedMosque(m),
      title: row.title,
      body: s.title,
      href: `/lessons/${s.id}`,
      topic: s.topic,
      teacher: s.teacher_name,
      // Uploaded audio has no url: its public storage URL (the thumbnail shows the audio tile).
      mediaUrl: row.url ?? (row.storage_path ? getLessonFilePublicUrl(db, row.storage_path) : null),
      seriesId: s.id,
    })
  }

  const lessonItems: FeedItem[] = []
  for (const row of (seriesRes.data ?? []) as unknown as SeriesRow[]) {
    const m = row.mosques
    if (!m) continue
    lessonItems.push({
      kind: 'lesson',
      id: row.id,
      createdAt: row.created_at,
      mosque: toFeedMosque(m),
      title: row.title,
      body: row.description,
      href: `/lessons/${row.id}`,
      topic: row.topic,
      teacher: row.teacher_name,
      seriesId: row.id,
      series: {
        id: row.id,
        recurrence: row.recurrence,
        days_of_week: row.days_of_week ?? [],
        start_time: row.start_time,
        starts_on: row.starts_on,
        ends_on: row.ends_on,
        timezone: m.timezone,
        duration_minutes: row.duration_minutes,
      },
    })
  }

  const postItems: FeedItem[] = []
  for (const row of (postRes.data ?? []) as unknown as PostJoinedRow[]) {
    const m = row.mosques
    if (!m) continue
    postItems.push({
      kind: row.kind,
      id: row.id,
      createdAt: row.created_at,
      mosque: toFeedMosque(m),
      title: row.title,
      body: row.body,
      href: `/mosques/${m.slug}`,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
    })
  }

  return mergeFeed([recordingItems, lessonItems, postItems], limit)
}

const FRESH_DAYS = 7

/**
 * Ids of the mosques a user follows — one round trip. The Following feed needs only
 * these, so it doesn't wait for getStoryMosques' freshness checks.
 */
export async function getFollowedMosqueIds(db: DB, userId: string): Promise<string[]> {
  const { data, error } = await db.from('mosque_follows').select('mosque_id').eq('user_id', userId)
  if (error) throw new Error(`Failed to load followed mosques: ${error.message}`)
  return (data ?? []).map((row) => row.mosque_id)
}

/**
 * Mosques for the stories row: the ones `userId` follows (newest follow first), or for
 * guests the most-followed claimed/verified mosques. `fresh` = new content in 7 days;
 * fresh mosques come first. Two round trips: the mosques, then three batched checks.
 */
export async function getStoryMosques(
  db: DB,
  userId: string | null,
  limit = 20,
): Promise<StoryMosque[]> {
  let mosques: Array<Omit<StoryMosque, 'fresh'>> = []

  if (userId) {
    const { data, error } = await db
      .from('mosque_follows')
      .select('created_at, mosques!inner(id, slug, name, city, status)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit)
    if (error) throw new Error(`Failed to load followed mosques: ${error.message}`)
    const rows = (data ?? []) as unknown as Array<{ mosques: Omit<StoryMosque, 'fresh'> | null }>
    mosques = rows.flatMap((row) => (row.mosques ? [row.mosques] : []))
  } else {
    const { data, error } = await db
      .from('mosques')
      .select('id, slug, name, city, status')
      .in('status', LIVE_STATUSES)
      .order('follower_count', { ascending: false })
      .order('name', { ascending: true })
      .limit(limit)
    if (error) throw new Error(`Failed to load mosques: ${error.message}`)
    mosques = data ?? []
  }

  if (mosques.length === 0) return []

  const ids = mosques.map((m) => m.id)
  const since = new Date(Date.now() - FRESH_DAYS * 24 * 60 * 60 * 1000).toISOString()

  const [seriesRes, postsRes, recRes] = await Promise.all([
    db.from('lesson_series').select('mosque_id').in('mosque_id', ids).gte('created_at', since),
    db.from('posts').select('mosque_id').in('mosque_id', ids).gte('created_at', since),
    db
      .from('resources')
      .select('lesson_series!inner(mosque_id)')
      .eq('kind', 'recording')
      .in('lesson_series.mosque_id', ids)
      .gte('created_at', since),
  ])

  // Freshness is decoration: if a check fails, show the ring as "seen" instead of failing.
  const fresh = new Set<string>()
  for (const row of seriesRes.data ?? []) fresh.add(row.mosque_id)
  for (const row of postsRes.data ?? []) fresh.add(row.mosque_id)
  for (const row of (recRes.data ?? []) as unknown as Array<{
    lesson_series: { mosque_id: string } | null
  }>) {
    if (row.lesson_series) fresh.add(row.lesson_series.mosque_id)
  }

  const withFresh = mosques.map((m) => ({ ...m, fresh: fresh.has(m.id) }))
  return [...withFresh.filter((m) => m.fresh), ...withFresh.filter((m) => !m.fresh)]
}
