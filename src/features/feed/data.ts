import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import { getFollowedMosqueIds, getStoryMosques, type StoryMosque } from '@/core/feed'
import { searchLessons } from '@/core/discover'
import type { SearchLessonsRow } from '@/core/lessons'
import { nextOccurrences } from '@/core/schedule'

/**
 * Per-request loaders shared by Home's sections (stories, feed, right rail) and Explore.
 * Wrapped in React cache() so two sections asking for the same data cost one query.
 */

/** Mosques the user follows (newest first, with `fresh`), up to 100 — also the Following ids. */
export const loadFollowedMosques = cache(async (userId: string): Promise<StoryMosque[]> => {
  const db = await createClient()
  return getStoryMosques(db, userId, 100)
})

/** Just the followed mosque ids (one query): what the feed and Follow buttons need. */
export const loadFollowedIds = cache(async (userId: string): Promise<string[]> => {
  const db = await createClient()
  return getFollowedMosqueIds(db, userId)
})

/** Most-followed claimed/verified mosques: guests' stories and "Suggested mosques". */
export const loadPopularMosques = cache(async (): Promise<StoryMosque[]> => {
  const db = await createClient()
  return getStoryMosques(db, null, 20)
})

/** Popular mosques the user doesn't follow yet. */
export async function loadSuggestedMosques(
  userId: string | null,
  limit: number,
): Promise<StoryMosque[]> {
  const [popular, followed] = await Promise.all([
    loadPopularMosques(),
    userId ? loadFollowedMosques(userId) : Promise.resolve([] as StoryMosque[]),
  ])
  const followedIds = new Set(followed.map((m) => m.id))
  return popular.filter((m) => !followedIds.has(m.id)).slice(0, limit)
}

export interface WeekLesson {
  lesson: SearchLessonsRow
  next: Date
}

/** Lessons happening in the next 7 days, soonest first. */
export const loadThisWeek = cache(async (limit: number): Promise<WeekLesson[]> => {
  const db = await createClient()
  const rows = await searchLessons(db, { limit: 80 })
  return upcomingWithin(rows, new Date(), 7, limit)
})

export function upcomingWithin(
  rows: SearchLessonsRow[],
  now: Date,
  days: number,
  limit: number,
): WeekLesson[] {
  const horizon = now.getTime() + days * 24 * 60 * 60 * 1000
  const items: WeekLesson[] = []
  for (const lesson of rows) {
    const [next] = nextOccurrences(
      {
        recurrence: lesson.recurrence,
        days_of_week: lesson.days_of_week ?? [],
        start_time: lesson.start_time,
        starts_on: lesson.starts_on,
        ends_on: lesson.ends_on,
      },
      lesson.mosque_timezone,
      { from: now, count: 1 },
    )
    if (next && next.getTime() <= horizon) items.push({ lesson, next })
  }
  items.sort((a, b) => a.next.getTime() - b.next.getTime())
  return items.slice(0, limit)
}
