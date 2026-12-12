import type { DB } from './client'
import type { Database } from './database.types'
import type { LessonSeriesRow } from './mosques'
import type { SearchLessonsRow } from './lessons'

export type LessonTopic = Database['public']['Enums']['lesson_topic']
export type LessonAudience = Database['public']['Enums']['lesson_audience']
export type MosqueStatus = Database['public']['Enums']['mosque_status']
export type NearbyMosqueRow = Database['public']['Functions']['nearby_mosques']['Returns'][number]

export const LESSON_TOPICS: readonly LessonTopic[] = [
  'quran',
  'tafsir',
  'hadith',
  'fiqh',
  'aqeedah',
  'seerah',
  'tajweed',
  'arabic',
  'family',
  'general',
] as const

export const LESSON_AUDIENCES: readonly LessonAudience[] = [
  'everyone',
  'men',
  'women',
  'youth',
  'kids',
] as const

export const DEFAULT_DEMO_CITY = {
  name: 'Cairo',
  lat: 30.0444,
  lng: 31.2357,
} as const

export interface DiscoverFilters {
  query?: string | null
  topic?: LessonTopic | null
  day?: number | null
  audience?: LessonAudience | null
  lat?: number | null
  lng?: number | null
  radiusKm?: number | null
  limit?: number | null
}

export interface ViewportBbox {
  south: number
  west: number
  north: number
  east: number
}

export interface MapMosque {
  id: string
  slug: string
  name: string
  city: string | null
  address: string | null
  timezone: string
  lat: number
  lng: number
  status: MosqueStatus
  follower_count: number
}

export function isLessonTopic(value: string | null | undefined): value is LessonTopic {
  return Boolean(value && (LESSON_TOPICS as readonly string[]).includes(value))
}

export function isLessonAudience(value: string | null | undefined): value is LessonAudience {
  return Boolean(value && (LESSON_AUDIENCES as readonly string[]).includes(value))
}

export async function searchLessons(
  db: DB,
  filters: DiscoverFilters = {},
): Promise<SearchLessonsRow[]> {
  const args: Database['public']['Functions']['search_lessons']['Args'] = {
    p_query: filters.query?.trim() ? filters.query.trim() : undefined,
    p_topic: filters.topic ?? undefined,
    p_day:
      typeof filters.day === 'number' &&
      Number.isInteger(filters.day) &&
      filters.day >= 0 &&
      filters.day <= 6
        ? filters.day
        : undefined,
    p_audience: filters.audience ?? undefined,
    p_lat: typeof filters.lat === 'number' && Number.isFinite(filters.lat) ? filters.lat : undefined,
    p_lng: typeof filters.lng === 'number' && Number.isFinite(filters.lng) ? filters.lng : undefined,
    p_radius_km:
      typeof filters.radiusKm === 'number' && filters.radiusKm > 0 ? filters.radiusKm : undefined,
    p_limit: typeof filters.limit === 'number' && filters.limit > 0 ? filters.limit : undefined,
  }

  const { data, error } = await db.rpc('search_lessons', args)

  if (error) {
    throw new Error(`Failed to search lessons: ${error.message}`)
  }

  return data ?? []
}

export async function mosquesInView(
  db: DB,
  bbox: ViewportBbox,
  limit = 300,
): Promise<MapMosque[]> {
  const safeLimit = Math.max(1, Math.min(limit, 300))

  const { data, error } = await db
    .from('mosques')
    .select('id, slug, name, city, address, timezone, lat, lng, status, follower_count')
    .gte('lat', bbox.south)
    .lte('lat', bbox.north)
    .gte('lng', bbox.west)
    .lte('lng', bbox.east)
    .order('status', { ascending: false })
    .limit(safeLimit)

  if (error) {
    throw new Error(`Failed to load mosques in viewport: ${error.message}`)
  }

  return data ?? []
}

export async function nearbyMosques(
  db: DB,
  lat: number,
  lng: number,
  radiusKm = 25,
  limit = 50,
): Promise<NearbyMosqueRow[]> {
  const { data, error } = await db.rpc('nearby_mosques', {
    p_lat: lat,
    p_lng: lng,
    p_radius_km: radiusKm,
    p_limit: limit,
  })

  if (error) {
    throw new Error(`Failed to find nearby mosques: ${error.message}`)
  }

  return data ?? []
}

export async function getMosqueActiveLessons(
  db: DB,
  mosqueId: string,
): Promise<LessonSeriesRow[]> {
  const { data, error } = await db
    .from('lesson_series')
    .select('*')
    .eq('mosque_id', mosqueId)
    .eq('is_active', true)
    .order('start_time', { ascending: true })

  if (error) {
    throw new Error(`Failed to load lessons for mosque "${mosqueId}": ${error.message}`)
  }

  return data ?? []
}
