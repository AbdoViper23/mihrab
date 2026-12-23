import { describe, expect, it } from 'vitest'
import {
  formatOccurrence,
  isoToZonedLocal,
  isValidTimeZone,
  nextOccurrences,
  safeTimeZone,
  zonedLocalToIso,
  type ScheduleSeries,
} from './schedule'

describe('nextOccurrences', () => {
  it('computes the next 3 occurrences for a weekly series in Africa/Cairo', () => {
    // Tue 2026-12-08 10:00 UTC (12:00 Cairo, UTC+2 in winter)
    const from = new Date('2026-12-08T10:00:00Z')
    const series: ScheduleSeries = {
      recurrence: 'weekly',
      days_of_week: [4], // Thursday
      start_time: '19:30:00',
    }

    const dates = nextOccurrences(series, 'Africa/Cairo', { from, count: 3 })
    expect(dates).toHaveLength(3)
    // Thu Dec 10, 17, 24 at 19:30 Cairo (UTC+2) => 17:30 UTC
    expect(dates[0].toISOString()).toBe('2026-12-10T17:30:00.000Z')
    expect(dates[1].toISOString()).toBe('2026-12-17T17:30:00.000Z')
    expect(dates[2].toISOString()).toBe('2026-12-24T17:30:00.000Z')
  })

  it('handles a mosque in Africa/Cairo viewed from America/Toronto', () => {
    // Tue 2026-12-08 15:00 UTC
    const from = new Date('2026-12-08T15:00:00Z')
    const series: ScheduleSeries = {
      recurrence: 'weekly',
      days_of_week: [4], // Thursday
      start_time: '19:30',
    }

    const [first] = nextOccurrences(series, 'Africa/Cairo', { from, count: 1 })
    // 19:30 Africa/Cairo (UTC+2) == 17:30 UTC == 12:30 America/Toronto (UTC-5)
    expect(first.toISOString()).toBe('2026-12-10T17:30:00.000Z')

    const formatted = formatOccurrence(first, 'America/Toronto', 'Africa/Cairo', {
      now: from,
      locale: 'en',
    })
    expect(formatted).toContain('Thu 12:30')
    expect(formatted).toContain('Toronto time')
    expect(formatted).toContain('19:30 Cairo')
    expect(formatted).toContain('in 2 days')
  })

  it('formats same-timezone occurrences cleanly', () => {
    const now = new Date('2026-12-08T10:00:00Z')
    const occ = new Date('2026-12-10T17:30:00Z') // Thu 19:30 Cairo
    const formatted = formatOccurrence(occ, 'Africa/Cairo', 'Africa/Cairo', {
      now,
      locale: 'en',
    })
    expect(formatted).toBe('Thu 19:30 (Cairo time) · in 2 days')
  })

  it('isolates Latin city names in Arabic so the line does not reorder', () => {
    const now = new Date('2026-12-08T10:00:00Z')
    const occ = new Date('2026-12-10T17:30:00Z') // Thu 19:30 Cairo == 12:30 Toronto
    const other = formatOccurrence(occ, 'America/Toronto', 'Africa/Cairo', { now, locale: 'ar' })
    expect(other).toContain('بتوقيتك')
    expect(other).toContain('بتوقيت \u2068Cairo\u2069')
    expect(other).not.toContain('Toronto')
    const same = formatOccurrence(occ, 'Africa/Cairo', 'Africa/Cairo', { now, locale: 'ar' })
    expect(same).toContain('(بتوقيت \u2068Cairo\u2069)')
  })

  it('returns [] for a weekly series with ends_on in the past', () => {
    const from = new Date('2026-12-10T12:00:00Z')
    const series: ScheduleSeries = {
      recurrence: 'weekly',
      days_of_week: [1, 4],
      start_time: '19:00',
      ends_on: '2026-12-01',
    }

    expect(nextOccurrences(series, 'Africa/Cairo', { from, count: 3 })).toEqual([])
  })

  it('respects starts_on and ends_on bounds on weekly series', () => {
    const from = new Date('2026-12-01T00:00:00Z')
    const series: ScheduleSeries = {
      recurrence: 'weekly',
      days_of_week: [4], // Thursday
      start_time: '19:30',
      starts_on: '2026-12-10',
      ends_on: '2026-12-17',
    }

    const dates = nextOccurrences(series, 'Africa/Cairo', { from, count: 5 })
    expect(dates.map((d) => d.toISOString())).toEqual([
      '2026-12-10T17:30:00.000Z',
      '2026-12-17T17:30:00.000Z',
    ])
  })

  it('handles one-off (once) series in the future and past', () => {
    const from = new Date('2026-12-10T10:00:00Z')
    const upcoming: ScheduleSeries = {
      recurrence: 'once',
      days_of_week: [],
      start_time: '20:00',
      starts_on: '2026-12-12',
    }
    const past: ScheduleSeries = {
      recurrence: 'once',
      days_of_week: [],
      start_time: '20:00',
      starts_on: '2026-12-09',
    }

    expect(nextOccurrences(upcoming, 'Africa/Cairo', { from })).toEqual([
      new Date('2026-12-12T18:00:00.000Z'),
    ])
    expect(nextOccurrences(past, 'Africa/Cairo', { from })).toEqual([])
  })
})

describe('timezone safety', () => {
  it('recognises valid and invalid IANA zones', () => {
    expect(isValidTimeZone('Africa/Cairo')).toBe(true)
    expect(isValidTimeZone('UTC')).toBe(true)
    expect(isValidTimeZone('Cairo')).toBe(false)
    expect(isValidTimeZone('GMT+2 Egypt')).toBe(false)
    expect(isValidTimeZone('')).toBe(false)
    expect(safeTimeZone('Not/AZone')).toBe('UTC')
  })

  it('does not throw for a mosque with a hand-typed bad timezone', () => {
    const series: ScheduleSeries = { recurrence: 'weekly', days_of_week: [4], start_time: '19:30' }
    const from = new Date('2026-12-08T10:00:00Z')
    const dates = nextOccurrences(series, 'Cairo time', { from, count: 1 })
    expect(dates).toHaveLength(1)
    expect(() => formatOccurrence(dates[0], 'Cairo time', 'Cairo time', { now: from })).not.toThrow()
  })
})

describe('zonedLocalToIso', () => {
  it('reads a datetime-local value in the mosque timezone, not the server one', () => {
    // 19:00 in Cairo (UTC+2 in December) is 17:00 UTC
    expect(zonedLocalToIso('2026-12-20T19:00', 'Africa/Cairo')).toBe('2026-12-20T17:00:00.000Z')
    expect(zonedLocalToIso('2026-12-20T19:00', 'Europe/London')).toBe('2026-12-20T19:00:00.000Z')
    expect(zonedLocalToIso('2026-12-20T19:00', 'America/Toronto')).toBe('2026-12-21T00:00:00.000Z')
  })

  it('round-trips with isoToZonedLocal and rejects garbage', () => {
    expect(isoToZonedLocal('2026-12-20T17:00:00.000Z', 'Africa/Cairo')).toBe('2026-12-20T19:00')
    expect(zonedLocalToIso('not a date', 'Africa/Cairo')).toBeNull()
  })
})
