import { describe, expect, it } from 'vitest'
import {
  aggregateUserCheckinsAcrossCircles,
  computeStreak,
  getBinaryHeatmapLevel,
  getHeatmapRange,
  getMultiHeatmapLevel,
  readHeatmapSettings,
} from './heatmap'
import { setHeatmapVisibilitySchema, toggleCheckinSchema } from './schemas/heatmap'

describe('heatmap pure helpers & schemas', () => {
  it('computes a 52-week Sun-aligned heatmap range ending on today', () => {
    // 2026-12-13 is a Sunday
    const range = getHeatmapRange('2026-12-13', 52)
    expect(range.to).toBe('2026-12-13')
    // 51 full weeks + Sunday of week 52 = 358 days
    expect(range.dates.length).toBe(51 * 7 + 1)
    expect(range.from).toBe(range.dates[0])
    expect(new Date(`${range.from}T00:00:00Z`).getUTCDay()).toBe(0) // Sunday
  })

  it('maps binary and multi-level heatmap counts accurately', () => {
    expect(getBinaryHeatmapLevel(0)).toBe(0)
    expect(getBinaryHeatmapLevel(1)).toBe(1)
    expect(getBinaryHeatmapLevel(5)).toBe(1)

    expect(getMultiHeatmapLevel(0)).toBe(0)
    expect(getMultiHeatmapLevel(1)).toBe(1)
    expect(getMultiHeatmapLevel(2)).toBe(2)
    expect(getMultiHeatmapLevel(3)).toBe(3)
    expect(getMultiHeatmapLevel(9)).toBe(3)
  })

  it('computes consecutive day streaks ending today or yesterday', () => {
    const today = '2026-12-13'
    expect(computeStreak(new Set(), today)).toBe(0)
    expect(computeStreak(new Set(['2026-12-13', '2026-12-12', '2026-12-11']), today)).toBe(3)
    // Gap on Dec 11 stops streak at 2
    expect(computeStreak(new Set(['2026-12-13', '2026-12-12', '2026-12-10']), today)).toBe(2)
    // Still active if yesterday was completed
    expect(computeStreak(new Set(['2026-12-12', '2026-12-11']), today)).toBe(2)
    // Broken if neither today nor yesterday
    expect(computeStreak(new Set(['2026-12-11', '2026-12-10']), today)).toBe(0)
  })

  it('reads heatmap settings safely from circle json', () => {
    expect(readHeatmapSettings({ heatmap: true, heatmap_goal: '  Read 2 pages  ' })).toEqual({
      enabled: true,
      goal: 'Read 2 pages',
    })
    expect(readHeatmapSettings({ attendance: true })).toEqual({
      enabled: false,
      goal: null,
    })
  })

  it('validates heatmap schemas', () => {
    expect(
      toggleCheckinSchema.safeParse({
        circle_id: '11111111-1111-4111-8111-111111111111',
        checkin_date: '2026-12-13',
      }).success,
    ).toBe(true)

    expect(
      toggleCheckinSchema.safeParse({
        circle_id: '11111111-1111-4111-8111-111111111111',
        checkin_date: '13/12/2026',
      }).success,
    ).toBe(false)

    expect(
      setHeatmapVisibilitySchema.safeParse({
        circle_id: '11111111-1111-4111-8111-111111111111',
        visible: true,
      }).success,
    ).toBe(true)
  })

  it('aggregates check-ins across multiple circles and maps 0/1/2/3+ color levels', () => {
    const counts = aggregateUserCheckinsAcrossCircles([
      { circle_id: 'c1', checkin_date: '2026-12-10' }, // 1 circle
      { circle_id: 'c1', checkin_date: '2026-12-10' }, // duplicate ignored
      { circle_id: 'c1', checkin_date: '2026-12-11' },
      { circle_id: 'c2', checkin_date: '2026-12-11' }, // 2 circles
      { circle_id: 'c1', checkin_date: '2026-12-12' },
      { circle_id: 'c2', checkin_date: '2026-12-12' },
      { circle_id: 'c3', checkin_date: '2026-12-12' }, // 3 circles
      { circle_id: 'c1', checkin_date: '2026-12-13' },
      { circle_id: 'c2', checkin_date: '2026-12-13' },
      { circle_id: 'c3', checkin_date: '2026-12-13' },
      { circle_id: 'c4', checkin_date: '2026-12-13' }, // 4 circles -> capped at level 3
    ])

    expect(counts).toEqual({
      '2026-12-10': 1,
      '2026-12-11': 2,
      '2026-12-12': 3,
      '2026-12-13': 4,
    })

    expect(getMultiHeatmapLevel(counts['2026-12-09'] ?? 0)).toBe(0) // white
    expect(getMultiHeatmapLevel(counts['2026-12-10'])).toBe(1) // light green
    expect(getMultiHeatmapLevel(counts['2026-12-11'])).toBe(2) // green
    expect(getMultiHeatmapLevel(counts['2026-12-12'])).toBe(3) // dark green
    expect(getMultiHeatmapLevel(counts['2026-12-13'])).toBe(3) // dark green
  })
})
