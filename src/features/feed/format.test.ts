import { describe, expect, it } from 'vitest'
import {
  compactAgo,
  formatClock,
  occurrenceParts,
  scheduleParts,
  shortMosqueName,
  weekdayName,
} from './format'

describe('shortMosqueName', () => {
  it('drops the leading "Masjid" / "مسجد"', () => {
    expect(shortMosqueName('Masjid Al-Noor')).toBe('Al-Noor')
    expect(shortMosqueName('مسجد النور')).toBe('النور')
    expect(shortMosqueName('Mosque Foundation')).toBe('Foundation')
  })
  it('keeps names without a prefix, and never returns empty', () => {
    expect(shortMosqueName('East London Mosque')).toBe('East London Mosque')
    expect(shortMosqueName('Masjid')).toBe('Masjid')
  })
})

describe('compactAgo', () => {
  const now = new Date('2026-12-13T12:00:00Z')
  it('uses short units in English', () => {
    expect(compactAgo('2026-12-13T11:55:00Z', now, 'en')).toBe('5m')
    expect(compactAgo('2026-12-13T10:00:00Z', now, 'en')).toBe('2h')
    expect(compactAgo('2026-12-10T12:00:00Z', now, 'en')).toBe('3d')
    expect(compactAgo('2026-11-29T12:00:00Z', now, 'en')).toBe('2w')
  })
  it('says "now" for the last minute and a date for old posts', () => {
    expect(compactAgo('2026-12-13T11:59:40Z', now, 'en')).toBe('now')
    expect(compactAgo('2026-10-01T12:00:00Z', now, 'en')).toBe('Oct 1')
    expect(compactAgo('2025-10-01T12:00:00Z', now, 'en')).toBe('Oct 1, 2025')
  })
  it('reads as a phrase in Arabic', () => {
    expect(compactAgo('2026-12-13T10:00:00Z', now, 'ar')).toContain('قبل')
  })
  it('is empty for a bad date', () => {
    expect(compactAgo('nope', now, 'en')).toBe('')
  })
})

describe('schedule formatting', () => {
  it('names weekdays from Sunday = 0', () => {
    expect(weekdayName(0, 'en')).toBe('Sunday')
    expect(weekdayName(4, 'en', 'short')).toBe('Thu')
  })
  it('formats wall-clock times in 24h', () => {
    expect(formatClock('19:30:00', 'en')).toBe('19:30')
    expect(formatClock('05:05', 'en')).toBe('05:05')
  })
  it('describes weekly and one-off lessons', () => {
    expect(
      scheduleParts({ recurrence: 'weekly', days_of_week: [2], start_time: '19:45:00' }, 'en'),
    ).toEqual({ kind: 'weekly', days: 'Tuesday', time: '19:45' })
    expect(
      scheduleParts({ recurrence: 'weekly', days_of_week: [4, 0, 2], start_time: '18:00' }, 'en'),
    ).toEqual({ kind: 'weekly', days: 'Sun, Tue, & Thu', time: '18:00' })
    expect(
      scheduleParts(
        { recurrence: 'once', days_of_week: [], start_time: '05:30', starts_on: '2026-12-19' },
        'en',
      ),
    ).toEqual({ kind: 'once', days: 'Sat, Dec 19', time: '05:30' })
  })
})

describe('occurrenceParts', () => {
  it('formats in the mosque time zone and counts calendar days there', () => {
    // Thu 17 Dec 2026 17:30 UTC = 19:30 in Cairo (UTC+2).
    const date = new Date('2026-12-17T17:30:00Z')
    const now = new Date('2026-12-15T21:00:00Z') // Tue 23:00 in Cairo
    expect(occurrenceParts(date, 'Africa/Cairo', now, 'en')).toEqual({
      weekday: 'Thu',
      time: '19:30',
      relative: 'in 2 days',
    })
  })
  it('says tomorrow across midnight in the mosque zone', () => {
    const date = new Date('2026-12-16T06:00:00Z') // Wed 08:00 Cairo
    const now = new Date('2026-12-15T22:30:00Z') // Wed 00:30 Cairo → today
    expect(occurrenceParts(date, 'Africa/Cairo', now, 'en').relative).toBe('today')
    const earlier = new Date('2026-12-15T21:30:00Z') // Tue 23:30 Cairo → tomorrow
    expect(occurrenceParts(date, 'Africa/Cairo', earlier, 'en').relative).toBe('tomorrow')
  })
})
