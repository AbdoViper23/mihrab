import { describe, expect, it } from 'vitest'
import { createTranslator } from 'next-intl'
import en from '@/i18n/messages/en/notifications.json'
import ar from '@/i18n/messages/ar/notifications.json'
import type { NotificationRow } from '@/core/notifications'
import { formatTimeAgo, toActivityItem, type ActivityContext } from './activity'

function row(partial: Partial<NotificationRow>): NotificationRow {
  return {
    id: 1,
    user_id: 'u1',
    type: 'lesson.new',
    title: 'English fallback',
    body: null,
    link: '/lessons/s1',
    actor_id: null,
    data: {},
    created_at: '2026-12-13T10:00:00Z',
    read_at: null,
    ...partial,
  }
}

const ctx: ActivityContext = {
  recordings: { r1: { url: 'https://youtu.be/-XqlPjTbwME', mosqueName: 'Masjid Al-Rahmah' } },
  postKinds: { p1: 'event', p2: 'announcement' },
  actors: { t1: 'Ustadh Tariq' },
}

describe('toActivityItem', () => {
  it('names the mosque behind a recording and keeps its link for the thumbnail', () => {
    const item = toActivityItem(
      row({
        type: 'recording.new',
        data: { resource_id: 'r1', series_id: 's1', series_title: 'Names of Allah', title: 'Al-Latif' },
      }),
      ctx,
    )
    expect(item.kind).toBe('recording')
    expect(item.messageKey).toBe('rows.recording')
    expect(item.values).toEqual({ actor: 'Masjid Al-Rahmah', title: 'Al-Latif' })
    expect(item.mediaUrl).toBe('https://youtu.be/-XqlPjTbwME')
  })

  it('falls back to the series when the recording context is missing', () => {
    const item = toActivityItem(
      row({ type: 'recording.new', data: { resource_id: 'gone', series_title: 'Tafsir', title: 'Session 3' } }),
      ctx,
    )
    expect(item.messageKey).toBe('rows.recordingInSeries')
    expect(item.values.actor).toBe('Tafsir')
    expect(item.mediaUrl).toBeNull()
  })

  it('tells events from announcements', () => {
    const data = { mosque_name: 'Masjid Al-Noor', title: 'Iftar' }
    expect(toActivityItem(row({ type: 'post.new', data: { ...data, post_id: 'p1' } }), ctx).kind).toBe('event')
    expect(toActivityItem(row({ type: 'post.new', data: { ...data, post_id: 'p2' } }), ctx).kind).toBe(
      'announcement',
    )
    expect(toActivityItem(row({ type: 'post.new', data }), ctx).kind).toBe('announcement')
  })

  it('uses the actor name for progress when known and never invents one', () => {
    const withActor = toActivityItem(
      row({ type: 'progress.new', actor_id: 't1', body: 'Good tajweed', data: { student_name: 'Yusuf' } }),
      ctx,
    )
    expect(withActor.messageKey).toBe('rows.progress')
    expect(withActor.values).toEqual({ actor: 'Ustadh Tariq', student: 'Yusuf' })
    expect(withActor.preview).toBe('Good tajweed')

    const noActor = toActivityItem(
      row({ type: 'message.new', actor_id: 'unknown', data: { student_name: 'Yusuf' } }),
      ctx,
    )
    expect(noActor.messageKey).toBe('rows.messageNoActor')
    expect(noActor.values).toEqual({ actor: 'Yusuf' })
  })

  it('falls back to the stored title for unknown types or thin payloads', () => {
    const item = toActivityItem(row({ type: 'something.else', title: 'Hello', read_at: '2026-12-13T11:00:00Z' }))
    expect(item.kind).toBe('other')
    expect(item.values).toEqual({ text: 'Hello' })
    expect(item.unread).toBe(false)
  })

  it('has a translation for every row key in en and ar', () => {
    const samples = [
      toActivityItem(row({ type: 'lesson.new', data: { mosque_name: 'M', title: 'T' } })),
      toActivityItem(row({ type: 'post.new', data: { mosque_name: 'M', title: 'T', post_id: 'p1' } }), ctx),
      toActivityItem(row({ type: 'post.new', data: { mosque_name: 'M', title: 'T' } })),
      toActivityItem(row({ type: 'recording.new', data: { resource_id: 'r1', title: 'T' } }), ctx),
      toActivityItem(row({ type: 'recording.new', data: { series_title: 'S', title: 'T' } })),
      toActivityItem(row({ type: 'progress.new', actor_id: 't1', data: { student_name: 'Y' } }), ctx),
      toActivityItem(row({ type: 'progress.new', data: { student_name: 'Y' } })),
      toActivityItem(row({ type: 'message.new', actor_id: 't1', data: { student_name: 'Y' } }), ctx),
      toActivityItem(row({ type: 'message.new', data: { student_name: 'Y' } })),
      toActivityItem(row({ type: 'x' })),
    ]
    for (const [locale, messages] of [
      ['en', en],
      ['ar', ar],
    ] as const) {
      const t = createTranslator({ locale, messages: { notifications: messages }, namespace: 'notifications' })
      for (const item of samples) {
        const text = t.markup(item.messageKey as Parameters<typeof t.markup>[0], {
          ...item.values,
          b: (chunks) => `[${chunks}]`,
        })
        expect(text).not.toContain('notifications.')
        expect(text).not.toContain('{')
      }
    }
  })
})

describe('formatTimeAgo', () => {
  const now = new Date('2026-12-13T12:00:00Z')
  it('uses the largest whole unit', () => {
    expect(formatTimeAgo('2026-12-13T11:59:40Z', now, 'en')).toBe('now')
    expect(formatTimeAgo('2026-12-13T11:55:00Z', now, 'en')).toBe('5m ago')
    expect(formatTimeAgo('2026-12-13T10:00:00Z', now, 'en')).toBe('2h ago')
    expect(formatTimeAgo('2026-12-12T09:00:00Z', now, 'en')).toBe('yesterday')
    expect(formatTimeAgo('2026-12-10T12:00:00Z', now, 'en')).toBe('3d ago')
    expect(formatTimeAgo('2026-11-29T12:00:00Z', now, 'en')).toBe('2w ago')
    expect(formatTimeAgo('2026-10-01T12:00:00Z', now, 'en')).toBe('Oct 1')
  })
  it('never shows the future and tolerates bad input', () => {
    expect(formatTimeAgo('2026-12-13T12:05:00Z', now, 'en')).toBe('now')
    expect(formatTimeAgo('nope', now, 'en')).toBe('')
  })
})
