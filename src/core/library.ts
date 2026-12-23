import type { DB } from './client'
import type { Database } from './database.types'
import { getLessonFilePublicUrl } from './lessons'
import { UPLOAD_PROVIDER } from './media'
import type { LessonSessionRow, ResourceRow } from './lessons'
import type { LessonSessionValues } from './schemas/library'

export type ResourceProvider = 'youtube' | 'soundcloud' | 'drive' | 'telegram' | 'upload' | 'other'
export type LessonTopic = Database['public']['Enums']['lesson_topic']

export function detectResourceProvider(rawUrl: string): ResourceProvider {
  try {
    const parsed = new URL(rawUrl)
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase()

    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'youtu.be' ||
      host === 'youtube-nocookie.com'
    ) {
      return 'youtube'
    }

    if (
      host === 'soundcloud.com' ||
      host === 'm.soundcloud.com' ||
      host === 'on.soundcloud.com'
    ) {
      return 'soundcloud'
    }

    if (host === 'drive.google.com' || host === 'docs.google.com') {
      return 'drive'
    }

    if (host === 't.me' || host === 'telegram.me' || host === 'telegram.dog') {
      return 'telegram'
    }

    return 'other'
  } catch {
    return 'other'
  }
}

export async function createLessonSession(
  db: DB,
  seriesId: string,
  values: LessonSessionValues,
): Promise<LessonSessionRow> {
  const { data, error } = await db
    .from('lesson_sessions')
    .insert({
      series_id: seriesId,
      session_date: values.session_date,
      title: values.title,
      summary: values.summary,
    })
    .select('*')
    .single()

  if (error) {
    throw new Error(error.message)
  }

  return data
}

export async function updateLessonSession(
  db: DB,
  sessionId: string,
  values: LessonSessionValues,
): Promise<LessonSessionRow> {
  const { data, error } = await db
    .from('lesson_sessions')
    .update({
      session_date: values.session_date,
      title: values.title,
      summary: values.summary,
    })
    .eq('id', sessionId)
    .select('*')
    .single()

  if (error) {
    throw new Error(error.message)
  }

  return data
}

export async function deleteLessonSession(db: DB, sessionId: string): Promise<void> {
  const { error } = await db.from('lesson_sessions').delete().eq('id', sessionId)
  if (error) {
    throw new Error(error.message)
  }
}

export async function attachExternalResource(
  db: DB,
  params: {
    seriesId: string
    sessionId: string | null
    kind: 'recording' | 'link'
    title: string
    url: string
  },
): Promise<ResourceRow> {
  const provider = detectResourceProvider(params.url)
  const { data, error } = await db
    .from('resources')
    .insert({
      series_id: params.seriesId,
      session_id: params.sessionId,
      kind: params.kind,
      title: params.title,
      url: params.url,
      provider,
    })
    .select('*')
    .single()

  if (error) {
    throw new Error(error.message)
  }

  return data
}

export async function createFileResource(
  db: DB,
  params: {
    seriesId: string
    sessionId: string | null
    title: string
    storagePath: string
  },
): Promise<ResourceRow> {
  const { data, error } = await db
    .from('resources')
    .insert({
      series_id: params.seriesId,
      session_id: params.sessionId,
      kind: 'file',
      title: params.title,
      storage_path: params.storagePath,
      url: null,
      provider: null,
    })
    .select('*')
    .single()

  if (error) {
    throw new Error(error.message)
  }

  return data
}

/** A recording the mosque uploaded (audio in storage); fires the followers' "new recording" notice. */
export async function createUploadedRecording(
  db: DB,
  params: {
    seriesId: string
    sessionId: string | null
    title: string
    storagePath: string
  },
): Promise<ResourceRow> {
  const { data, error } = await db
    .from('resources')
    .insert({
      series_id: params.seriesId,
      session_id: params.sessionId,
      kind: 'recording',
      title: params.title,
      storage_path: params.storagePath,
      url: null,
      provider: UPLOAD_PROVIDER,
    })
    .select('*')
    .single()

  if (error) {
    throw new Error(error.message)
  }

  return data
}

export async function deleteResource(db: DB, resourceId: string): Promise<void> {
  const { data: existing, error: fetchError } = await db
    .from('resources')
    .select('id, storage_path')
    .eq('id', resourceId)
    .maybeSingle()

  if (fetchError) {
    throw new Error(fetchError.message)
  }

  if (existing?.storage_path) {
    await db.storage.from('lesson-files').remove([existing.storage_path])
  }

  const { error } = await db.from('resources').delete().eq('id', resourceId)
  if (error) {
    throw new Error(error.message)
  }
}

export interface LibrarySearchFilters {
  q?: string
  topic?: LessonTopic
  mosqueId?: string
  teacher?: string
  limit?: number
}

export interface LibraryResourceItem {
  id: string
  title: string
  kind: ResourceRow['kind']
  url: string | null
  storage_path: string | null
  public_url: string | null
  provider: string | null
  created_at: string
  series_id: string
  series_title: string
  topic: LessonTopic
  teacher_name: string
  mosque_id: string
  mosque_slug: string
  mosque_name: string
}

interface JoinedResourceRow {
  id: string
  title: string
  kind: ResourceRow['kind']
  url: string | null
  storage_path: string | null
  provider: string | null
  created_at: string
  series_id: string
  lesson_series: {
    id: string
    title: string
    topic: LessonTopic
    teacher_name: string
    mosque_id: string
    mosques: {
      id: string
      slug: string
      name: string
    } | null
  } | null
}

export async function searchLibrary(
  db: DB,
  filters: LibrarySearchFilters = {},
): Promise<LibraryResourceItem[]> {
  let query = db
    .from('resources')
    .select(
      'id, title, kind, url, storage_path, provider, created_at, series_id, lesson_series!inner(id, title, topic, teacher_name, mosque_id, mosques!inner(id, slug, name))',
    )
    .order('created_at', { ascending: false })
    .limit(filters.limit ?? 60)

  if (filters.topic) {
    query = query.eq('lesson_series.topic', filters.topic)
  }

  if (filters.mosqueId) {
    query = query.eq('lesson_series.mosque_id', filters.mosqueId)
  }

  if (filters.teacher && filters.teacher.trim().length > 0) {
    query = query.ilike('lesson_series.teacher_name', `%${filters.teacher.trim()}%`)
  }

  const { data, error } = await query

  if (error) {
    throw new Error(`Failed to search library: ${error.message}`)
  }

  const rows = (data ?? []) as unknown as JoinedResourceRow[]
  const qLower = filters.q?.trim().toLowerCase() ?? ''

  const items: LibraryResourceItem[] = []
  for (const row of rows) {
    const series = row.lesson_series
    const mosque = series?.mosques
    if (!series || !mosque) continue

    if (qLower) {
      const haystack = `${row.title} ${series.title} ${series.teacher_name} ${mosque.name}`.toLowerCase()
      if (!haystack.includes(qLower)) continue
    }

    const publicUrl = row.storage_path
      ? getLessonFilePublicUrl(db, row.storage_path)
      : row.url

    items.push({
      id: row.id,
      title: row.title,
      kind: row.kind,
      url: row.url,
      storage_path: row.storage_path,
      public_url: publicUrl,
      provider: row.provider,
      created_at: row.created_at,
      series_id: series.id,
      series_title: series.title,
      topic: series.topic,
      teacher_name: series.teacher_name,
      mosque_id: mosque.id,
      mosque_slug: mosque.slug,
      mosque_name: mosque.name,
    })
  }

  return items
}

export interface LibraryMosqueOption {
  id: string
  name: string
  city: string | null
}

export async function listLibraryMosques(db: DB): Promise<LibraryMosqueOption[]> {
  const { data, error } = await db
    .from('mosques')
    .select('id, name, city')
    .order('name', { ascending: true })
    .limit(200)

  if (error) {
    throw new Error(`Failed to list mosques: ${error.message}`)
  }

  return data ?? []
}
