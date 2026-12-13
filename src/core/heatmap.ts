import type { DB } from './client'
import type { Json } from './database.types'
import { isUuid } from './mosques'

export interface HeatmapSettings {
  enabled: boolean
  goal: string | null
}

export interface HeatmapRange {
  from: string
  to: string
  dates: string[]
}

export interface SharedMemberHeatmap {
  userId: string
  displayName: string
  dates: string[]
}

const MS_PER_DAY = 24 * 60 * 60 * 1000

function parseUtcDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1))
}

function formatUtcDate(date: Date): string {
  const y = date.getUTCFullYear()
  const m = String(date.getUTCMonth() + 1).padStart(2, '0')
  const d = String(date.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addUtcDays(iso: string, delta: number): string {
  const dt = parseUtcDate(iso)
  return formatUtcDate(new Date(dt.getTime() + delta * MS_PER_DAY))
}

export function readHeatmapSettings(raw: Json): HeatmapSettings {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const obj = raw as Record<string, unknown>
    const enabled = obj.heatmap === true
    const rawGoal = typeof obj.heatmap_goal === 'string' ? obj.heatmap_goal.trim() : ''
    return {
      enabled,
      goal: rawGoal.length > 0 ? rawGoal : null,
    }
  }
  return { enabled: false, goal: null }
}

/**
 * Returns a Sun-aligned range spanning `weeks` full columns ending on `today`.
 * Example: for weeks=52, starts on the Sunday 51 weeks before the Sunday of `today`'s week.
 */
export function getHeatmapRange(today: string, weeks = 52): HeatmapRange {
  const safeWeeks = Math.max(1, Math.min(104, Math.floor(weeks)))
  const endDate = parseUtcDate(today)
  const endDow = endDate.getUTCDay() // 0 = Sun ... 6 = Sat
  const startOfCurrentWeek = new Date(endDate.getTime() - endDow * MS_PER_DAY)
  const startDate = new Date(startOfCurrentWeek.getTime() - (safeWeeks - 1) * 7 * MS_PER_DAY)

  const dates: string[] = []
  for (let ms = startDate.getTime(); ms <= endDate.getTime(); ms += MS_PER_DAY) {
    dates.push(formatUtcDate(new Date(ms)))
  }

  return {
    from: dates[0] ?? today,
    to: dates[dates.length - 1] ?? today,
    dates,
  }
}

export function getBinaryHeatmapLevel(count: number): 0 | 1 {
  return count >= 1 ? 1 : 0
}

export function getMultiHeatmapLevel(count: number): 0 | 1 | 2 | 3 {
  if (count <= 0) return 0
  if (count === 1) return 1
  if (count === 2) return 2
  return 3
}

/**
 * Counts consecutive checked-in days ending on `today` (or yesterday if `today`
 * has not been confirmed yet).
 */
export function computeStreak(datesSet: ReadonlySet<string>, today: string): number {
  let cursor = today
  if (!datesSet.has(cursor)) {
    const yesterday = addUtcDays(today, -1)
    if (!datesSet.has(yesterday)) return 0
    cursor = yesterday
  }

  let streak = 0
  while (datesSet.has(cursor)) {
    streak++
    cursor = addUtcDays(cursor, -1)
  }
  return streak
}

export interface OverallHeatmapSummary {
  counts: Record<string, number>
  activeDays: number
  totalCheckins: number
}

/**
 * Aggregates a user's daily check-ins across all circles.
 * Deduplicates by `(circle_id, checkin_date)` so each circle counts at most once per day.
 */
export function aggregateUserCheckinsAcrossCircles(
  rows: ReadonlyArray<{ circle_id: string; checkin_date: string }>,
): Record<string, number> {
  const circlesByDate = new Map<string, Set<string>>()
  for (const row of rows) {
    let set = circlesByDate.get(row.checkin_date)
    if (!set) {
      set = new Set<string>()
      circlesByDate.set(row.checkin_date, set)
    }
    set.add(row.circle_id)
  }

  const counts: Record<string, number> = {}
  for (const [date, circleSet] of circlesByDate.entries()) {
    counts[date] = circleSet.size
  }
  return counts
}

export async function getUserOverallHeatmap(
  db: DB,
  userId: string,
  from: string,
  to: string,
): Promise<OverallHeatmapSummary> {
  if (!isUuid(userId)) {
    return { counts: {}, activeDays: 0, totalCheckins: 0 }
  }

  const { data, error } = await db
    .from('circle_heatmap_checkins')
    .select('circle_id, checkin_date')
    .eq('user_id', userId)
    .gte('checkin_date', from)
    .lte('checkin_date', to)

  if (error) {
    throw new Error(`Failed to load overall heatmap: ${error.message}`)
  }

  const counts = aggregateUserCheckinsAcrossCircles(data ?? [])
  const values = Object.values(counts)
  const activeDays = values.length
  const totalCheckins = values.reduce((sum, n) => sum + n, 0)

  return { counts, activeDays, totalCheckins }
}

export async function getMyCircleCheckins(
  db: DB,
  circleId: string,
  userId: string,
  from: string,
  to: string,
): Promise<string[]> {
  if (!isUuid(circleId) || !isUuid(userId)) return []

  const { data, error } = await db
    .from('circle_heatmap_checkins')
    .select('checkin_date')
    .eq('circle_id', circleId)
    .eq('user_id', userId)
    .gte('checkin_date', from)
    .lte('checkin_date', to)
    .order('checkin_date', { ascending: true })

  if (error) {
    throw new Error(`Failed to load check-ins: ${error.message}`)
  }

  return (data ?? []).map((r) => r.checkin_date)
}

export async function getMyCircleHeatmapVisibility(
  db: DB,
  circleId: string,
  userId: string,
): Promise<boolean> {
  if (!isUuid(circleId) || !isUuid(userId)) return false

  const { data, error } = await db
    .from('circle_members')
    .select('heatmap_visible')
    .eq('circle_id', circleId)
    .eq('user_id', userId)
    .maybeSingle()

  if (error) {
    throw new Error(`Failed to load heatmap visibility: ${error.message}`)
  }

  return data?.heatmap_visible === true
}

export async function getCircleAggregateHeatmap(
  db: DB,
  circleId: string,
  from: string,
  to: string,
): Promise<Record<string, number>> {
  if (!isUuid(circleId)) return {}

  const { data, error } = await db.rpc('get_circle_heatmap', {
    p_circle_id: circleId,
    p_from: from,
    p_to: to,
  })

  if (error) {
    throw new Error(`Failed to load circle heatmap: ${error.message}`)
  }

  const counts: Record<string, number> = {}
  for (const row of data ?? []) {
    counts[row.checkin_date] = row.contributor_count
  }
  return counts
}

export async function getSharedMemberHeatmaps(
  db: DB,
  circleId: string,
  excludeUserId: string,
  from: string,
  to: string,
): Promise<SharedMemberHeatmap[]> {
  if (!isUuid(circleId)) return []

  const [{ data: visibleMembers }, { data: checkins, error: checkErr }] = await Promise.all([
    db
      .from('circle_members')
      .select('user_id')
      .eq('circle_id', circleId)
      .eq('heatmap_visible', true)
      .neq('user_id', excludeUserId),
    db
      .from('circle_heatmap_checkins')
      .select('user_id, checkin_date')
      .eq('circle_id', circleId)
      .neq('user_id', excludeUserId)
      .gte('checkin_date', from)
      .lte('checkin_date', to)
      .order('checkin_date', { ascending: true }),
  ])

  if (checkErr) {
    throw new Error(`Failed to load shared member heatmaps: ${checkErr.message}`)
  }

  const datesByUser = new Map<string, string[]>()
  for (const m of visibleMembers ?? []) {
    if (!datesByUser.has(m.user_id)) {
      datesByUser.set(m.user_id, [])
    }
  }
  for (const c of checkins ?? []) {
    const list = datesByUser.get(c.user_id) ?? []
    list.push(c.checkin_date)
    datesByUser.set(c.user_id, list)
  }

  const userIds = Array.from(datesByUser.keys())
  if (userIds.length === 0) return []

  const { data: profiles } = await db
    .from('profiles')
    .select('id, display_name')
    .in('id', userIds)

  const namesById = new Map((profiles ?? []).map((p) => [p.id, p.display_name]))

  return userIds
    .map((userId) => ({
      userId,
      displayName: namesById.get(userId) || 'Member',
      dates: datesByUser.get(userId) ?? [],
    }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName))
}

export async function toggleCircleCheckin(
  db: DB,
  circleId: string,
  userId: string,
  checkinDate: string,
): Promise<{ checkedIn: boolean }> {
  const { data: existing, error: findErr } = await db
    .from('circle_heatmap_checkins')
    .select('checkin_date')
    .eq('circle_id', circleId)
    .eq('user_id', userId)
    .eq('checkin_date', checkinDate)
    .maybeSingle()

  if (findErr) {
    throw new Error(`Failed to check today's check-in: ${findErr.message}`)
  }

  if (existing) {
    const { error: delErr } = await db
      .from('circle_heatmap_checkins')
      .delete()
      .eq('circle_id', circleId)
      .eq('user_id', userId)
      .eq('checkin_date', checkinDate)

    if (delErr) {
      throw new Error(`Failed to undo check-in: ${delErr.message}`)
    }
    return { checkedIn: false }
  }

  const { error: insErr } = await db.from('circle_heatmap_checkins').insert({
    circle_id: circleId,
    user_id: userId,
    checkin_date: checkinDate,
  })

  if (insErr) {
    throw new Error(`Failed to confirm check-in: ${insErr.message}`)
  }
  return { checkedIn: true }
}

export async function setCircleHeatmapVisibility(
  db: DB,
  circleId: string,
  userId: string,
  visible: boolean,
): Promise<void> {
  const { error } = await db
    .from('circle_members')
    .update({ heatmap_visible: visible })
    .eq('circle_id', circleId)
    .eq('user_id', userId)

  if (error) {
    throw new Error(`Failed to update heatmap visibility: ${error.message}`)
  }
}
