import type { DB } from './client'
import type { Database } from './database.types'

export type MosqueRow = Database['public']['Tables']['mosques']['Row']
export type LessonSeriesRow = Database['public']['Tables']['lesson_series']['Row']
export type PostRow = Database['public']['Tables']['posts']['Row']
export type CircleRow = Database['public']['Tables']['circles']['Row']

export interface MosqueWeekData {
  series: LessonSeriesRow[]
  posts: PostRow[]
  circles: CircleRow[]
}

export async function getMosqueBySlug(db: DB, slug: string): Promise<MosqueRow | null> {
  const { data, error } = await db
    .from('mosques')
    .select('*')
    .eq('slug', slug)
    .maybeSingle()

  if (error) {
    throw new Error(`Failed to fetch mosque by slug "${slug}": ${error.message}`)
  }

  return data
}

export async function getMosqueWeek(db: DB, mosqueId: string): Promise<MosqueWeekData> {
  const [seriesResult, postsResult, circlesResult] = await Promise.all([
    db
      .from('lesson_series')
      .select('*')
      .eq('mosque_id', mosqueId)
      .eq('is_active', true)
      .order('start_time', { ascending: true }),
    db
      .from('posts')
      .select('*')
      .eq('mosque_id', mosqueId)
      .order('created_at', { ascending: false })
      .limit(20),
    db
      .from('circles')
      .select('*')
      .eq('mosque_id', mosqueId)
      .eq('listed', true)
      .order('created_at', { ascending: false }),
  ])

  if (seriesResult.error) {
    throw new Error(`Failed to fetch lesson series for mosque: ${seriesResult.error.message}`)
  }
  if (postsResult.error) {
    throw new Error(`Failed to fetch posts for mosque: ${postsResult.error.message}`)
  }
  if (circlesResult.error) {
    throw new Error(`Failed to fetch listed circles for mosque: ${circlesResult.error.message}`)
  }

  return {
    series: seriesResult.data ?? [],
    posts: postsResult.data ?? [],
    circles: circlesResult.data ?? [],
  }
}
