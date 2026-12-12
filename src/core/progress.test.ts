import { describe, expect, it, vi } from 'vitest'
import type { DB } from './client'
import {
  addProgress,
  createSession,
  formatStars,
  formatSurahRange,
  saveAttendance,
  sendMessage,
} from './progress'
import { progressEntrySchema } from './schemas/progress'

describe('progress core helpers & schemas', () => {
  it('validates surah/ayah bounds and range direction', () => {
    const valid = progressEntrySchema.safeParse({
      student_id: '11111111-1111-4111-8111-111111111111',
      kind: 'memorization',
      surah_from: 78,
      ayah_from: 1,
      surah_to: 78,
      ayah_to: 40,
      tajweed_rating: 4,
      fluency_rating: 5,
    })
    expect(valid.success).toBe(true)

    // An-Naba only has 40 ayahs
    const overAyahCount = progressEntrySchema.safeParse({
      student_id: '11111111-1111-4111-8111-111111111111',
      kind: 'memorization',
      surah_from: 78,
      ayah_from: 1,
      surah_to: 78,
      ayah_to: 45,
    })
    expect(overAyahCount.success).toBe(false)

    // Backwards range rejected
    const backwards = progressEntrySchema.safeParse({
      student_id: '11111111-1111-4111-8111-111111111111',
      kind: 'revision',
      surah_from: 78,
      ayah_from: 10,
      surah_to: 78,
      ayah_to: 5,
    })
    expect(backwards.success).toBe(false)
  })

  it('formats surah ranges in English and Arabic and stars', () => {
    expect(
      formatSurahRange({ surah_from: 78, ayah_from: 1, surah_to: 78, ayah_to: 10 }, 'en'),
    ).toBe('An-Naba 1–10')
    expect(
      formatSurahRange({ surah_from: 78, ayah_from: 1, surah_to: 78, ayah_to: 10 }, 'ar'),
    ).toBe('النبأ 1–10')
    expect(formatStars(4)).toBe('★★★★☆')
  })

  it('creates session, saves attendance, adds progress, and sends messages', async () => {
    const single = vi.fn().mockResolvedValue({ data: { id: 'row-1' }, error: null })
    const select = vi.fn().mockReturnValue({ single })
    const insert = vi.fn().mockReturnValue({ select })
    const upsert = vi.fn().mockResolvedValue({ error: null })

    const db = {
      from: vi.fn().mockReturnValue({ insert, upsert }),
    } as unknown as DB

    await createSession(db, 'c1', { sessionDate: '2026-12-13', title: 'Saturday' })
    expect(db.from).toHaveBeenCalledWith('circle_sessions')

    await saveAttendance(db, 's1', [
      { student_id: 'st1', status: 'present', note: null },
    ])
    expect(db.from).toHaveBeenCalledWith('attendance')
    expect(upsert).toHaveBeenCalledWith(
      [{ session_id: 's1', student_id: 'st1', status: 'present', note: null }],
      { onConflict: 'session_id,student_id' },
    )

    await addProgress(db, {
      student_id: 'st1',
      session_id: 's1',
      kind: 'memorization',
      surah_from: 78,
      ayah_from: 1,
      surah_to: 78,
      ayah_to: 10,
      tajweed_rating: 4,
      fluency_rating: 4,
      grade: null,
      note: 'Great',
    })
    expect(db.from).toHaveBeenCalledWith('progress_entries')

    await sendMessage(db, 'st1', '  JazakAllah khair  ')
    expect(db.from).toHaveBeenCalledWith('student_messages')
    expect(insert).toHaveBeenLastCalledWith({
      student_id: 'st1',
      body: 'JazakAllah khair',
    })
  })
})
