import type { DB } from './client'
import type { Database } from './database.types'
import type { LessonSeriesRow, MosqueRow } from './mosques'

export type SearchLessonsRow = Database['public']['Functions']['search_lessons']['Returns'][number]
export type LessonSessionRow = Database['public']['Tables']['lesson_sessions']['Row']
export type ResourceRow = Database['public']['Tables']['resources']['Row']

export interface LessonSessionWithResources extends LessonSessionRow {
  resources: ResourceRow[]
}

export interface SeriesDetail {
  series: LessonSeriesRow
  mosque: MosqueRow
  sessions: LessonSessionWithResources[]
  unattachedResources: ResourceRow[]
}

export async function getSeries(db: DB, id: string): Promise<SeriesDetail | null> {
  const { data: series, error: seriesError } = await db
    .from('lesson_series')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (seriesError) {
    throw new Error(`Failed to fetch lesson series "${id}": ${seriesError.message}`)
  }
  if (!series) {
    return null
  }

  const [mosqueResult, sessionsResult, resourcesResult] = await Promise.all([
    db.from('mosques').select('*').eq('id', series.mosque_id).single(),
    db
      .from('lesson_sessions')
      .select('*')
      .eq('series_id', series.id)
      .order('session_date', { ascending: false })
      .order('created_at', { ascending: false }),
    db
      .from('resources')
      .select('*')
      .eq('series_id', series.id)
      .order('created_at', { ascending: false }),
  ])

  if (mosqueResult.error) {
    throw new Error(`Failed to fetch mosque for series "${id}": ${mosqueResult.error.message}`)
  }
  if (sessionsResult.error) {
    throw new Error(`Failed to fetch sessions for series "${id}": ${sessionsResult.error.message}`)
  }
  if (resourcesResult.error) {
    throw new Error(`Failed to fetch resources for series "${id}": ${resourcesResult.error.message}`)
  }

  const resourcesBySession = new Map<string, ResourceRow[]>()
  const unattachedResources: ResourceRow[] = []

  for (const resource of resourcesResult.data ?? []) {
    if (resource.session_id) {
      const list = resourcesBySession.get(resource.session_id) ?? []
      list.push(resource)
      resourcesBySession.set(resource.session_id, list)
    } else {
      unattachedResources.push(resource)
    }
  }

  const sessions: LessonSessionWithResources[] = (sessionsResult.data ?? []).map((session) => ({
    ...session,
    resources: resourcesBySession.get(session.id) ?? [],
  }))

  return {
    series,
    mosque: mosqueResult.data,
    sessions,
    unattachedResources,
  }
}

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/

export function extractYouTubeId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl)
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase()

    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0] ?? ''
      return YOUTUBE_ID_RE.test(id) ? id : null
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const vParam = parsed.searchParams.get('v')
      if (vParam && YOUTUBE_ID_RE.test(vParam)) return vParam

      const segments = parsed.pathname.split('/').filter(Boolean)
      if (
        segments.length >= 2 &&
        (segments[0] === 'embed' || segments[0] === 'shorts' || segments[0] === 'live') &&
        YOUTUBE_ID_RE.test(segments[1])
      ) {
        return segments[1]
      }
    }
  } catch {
    return null
  }
  return null
}

export function getYouTubeEmbedUrl(rawUrl: string): string | null {
  const id = extractYouTubeId(rawUrl)
  return id ? `https://www.youtube-nocookie.com/embed/${id}` : null
}

export function getLessonFilePublicUrl(db: DB, storagePath: string): string {
  const { data } = db.storage.from('lesson-files').getPublicUrl(storagePath)
  return data.publicUrl
}

export function buildWhatsAppShareUrl(text: string, url: string): string {
  const trimmedText = text.trim()
  const trimmedUrl = url.trim()
  const payload = trimmedText && trimmedUrl ? `${trimmedText}\n${trimmedUrl}` : trimmedText || trimmedUrl
  return `https://wa.me/?text=${encodeURIComponent(payload)}`
}
