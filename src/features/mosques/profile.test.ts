import { describe, expect, it } from 'vitest'
import { directionsUrl, slotLabels, timeAgo, weekTimetable } from './profile'

describe('directionsUrl', () => {
  it('builds a Google Maps directions link to the coordinates', () => {
    expect(directionsUrl(30.0444, 31.2357)).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=30.0444,31.2357',
    )
  })
})

describe('weekTimetable', () => {
  // Saturday 2026-12-12 10:00 UTC = 12:00 in Cairo.
  const now = new Date('2026-12-12T10:00:00Z')
  const base = { recurrence: 'weekly' as const, starts_on: null, ends_on: null, teacher_name: 'Sheikh A' }

  it('lists the next 7 days soonest first, in the mosque time zone', () => {
    const rows = weekTimetable(
      [
        { ...base, id: 'thu', title: 'Tafsir', days_of_week: [4], start_time: '19:30' },
        { ...base, id: 'sun', title: 'Hadith', days_of_week: [0], start_time: '20:00:00' },
      ],
      'Africa/Cairo',
      'en',
      now,
    )
    expect(rows.map((r) => r.seriesId)).toEqual(['sun', 'thu'])
    expect(rows[0]).toMatchObject({ day: 'Sun', time: '20:00', title: 'Hadith' })
    expect(rows[1]).toMatchObject({ day: 'Thu', time: '19:30' })
  })

  it('repeats a lesson held on several days and drops anything past 7 days', () => {
    const rows = weekTimetable(
      [{ ...base, id: 'x', title: 'Tajweed', days_of_week: [1, 3], start_time: '18:15' }],
      'Africa/Cairo',
      'en',
      now,
    )
    expect(rows).toHaveLength(2)
    expect(rows.every((r) => r.date.getTime() - now.getTime() <= 7 * 864e5)).toBe(true)
  })
})

describe('slotLabels', () => {
  it('uses 24h time in English', () => {
    expect(slotLabels(new Date('2026-12-17T17:30:00Z'), 'Africa/Cairo', 'en')).toEqual({
      day: 'Thu',
      time: '19:30',
    })
  })
})

describe('timeAgo', () => {
  const now = new Date('2026-12-13T12:00:00Z')
  it('is compact for recent posts and a date after a week', () => {
    expect(timeAgo('2026-12-13T10:00:00Z', now, 'en')).toBe('2h ago')
    expect(timeAgo('2026-12-11T12:00:00Z', now, 'en')).toBe('2d ago')
    expect(timeAgo('2026-12-01T12:00:00Z', now, 'en')).toBe('Dec 1')
  })
})
