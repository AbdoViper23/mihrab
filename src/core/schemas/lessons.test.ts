import { describe, expect, it } from 'vitest'
import { lessonSeriesSchema } from './lessons'

describe('lessonSeriesSchema', () => {
  it('accepts a valid weekly lesson and deduplicates/sorts days', () => {
    const res = lessonSeriesSchema.safeParse({
      title: 'Tafsir Surah Yusuf',
      teacher_name: 'Sheikh Ahmad',
      topic: 'tafsir',
      audience: 'everyone',
      level: 'all',
      recurrence: 'weekly',
      days_of_week: [4, 1, 4],
      start_time: '19:30',
      duration_minutes: 60,
      location_note: 'Main hall',
    })

    expect(res.success).toBe(true)
    if (res.success) {
      expect(res.data.days_of_week).toEqual([1, 4])
    }
  })

  it('rejects weekly lesson without days_of_week', () => {
    const res = lessonSeriesSchema.safeParse({
      title: 'Tafsir Surah Yusuf',
      topic: 'tafsir',
      audience: 'everyone',
      level: 'all',
      recurrence: 'weekly',
      days_of_week: [],
      start_time: '19:30',
      duration_minutes: 60,
    })
    expect(res.success).toBe(false)
  })

  it('accepts a valid one-time lesson and requires starts_on', () => {
    const valid = lessonSeriesSchema.safeParse({
      title: 'Ramadan Prep Seminar',
      topic: 'general',
      audience: 'everyone',
      level: 'all',
      recurrence: 'once',
      days_of_week: [],
      start_time: '18:00',
      duration_minutes: 90,
      starts_on: '2026-12-20',
    })
    expect(valid.success).toBe(true)

    const missingDate = lessonSeriesSchema.safeParse({
      title: 'Ramadan Prep Seminar',
      topic: 'general',
      audience: 'everyone',
      level: 'all',
      recurrence: 'once',
      days_of_week: [],
      start_time: '18:00',
      duration_minutes: 90,
    })
    expect(missingDate.success).toBe(false)
  })

  it('rejects ends_on before starts_on', () => {
    const res = lessonSeriesSchema.safeParse({
      title: 'Fiqh Class',
      topic: 'fiqh',
      audience: 'men',
      level: 'beginner',
      recurrence: 'weekly',
      days_of_week: [2],
      start_time: '20:00',
      duration_minutes: 45,
      starts_on: '2026-12-20',
      ends_on: '2026-12-10',
    })
    expect(res.success).toBe(false)
  })
})
