import { describe, expect, it } from 'vitest'
import {
  extractNotificationData,
  groupNotificationsByDay,
  type NotificationRow,
} from './notifications'

function makeNotification(id: number, createdAt: string): NotificationRow {
  return {
    id,
    user_id: '11111111-1111-4111-8111-111111111111',
    type: 'lesson.new',
    title: 'New lesson',
    body: 'Tafsir',
    link: '/lessons/abc',
    actor_id: null,
    data: { mosque_name: 'Masjid Al-Noor', title: 'Tafsir' },
    read_at: null,
    created_at: createdAt,
  }
}

describe('notifications helpers', () => {
  it('groups notifications by UTC day preserving order', () => {
    const grouped = groupNotificationsByDay([
      makeNotification(3, '2026-12-12T15:00:00Z'),
      makeNotification(2, '2026-12-12T09:00:00Z'),
      makeNotification(1, '2026-12-11T20:00:00Z'),
    ])

    expect(grouped).toHaveLength(2)
    expect(grouped[0].dayKey).toBe('2026-12-12')
    expect(grouped[0].items.map((n) => n.id)).toEqual([3, 2])
    expect(grouped[1].dayKey).toBe('2026-12-11')
    expect(grouped[1].items.map((n) => n.id)).toEqual([1])
  })

  it('safely extracts typed fields from notification jsonb data', () => {
    expect(
      extractNotificationData({
        mosque_name: 'Masjid Al-Noor',
        title: 'Surah Yusuf',
        extra: 123,
      }),
    ).toEqual({
      mosque_name: 'Masjid Al-Noor',
      series_title: undefined,
      title: 'Surah Yusuf',
      student_name: undefined,
    })

    expect(extractNotificationData(null)).toEqual({})
  })
})
