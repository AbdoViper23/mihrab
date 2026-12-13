import { describe, expect, it } from 'vitest'
import { createTranslator } from 'next-intl'
import en from '@/i18n/messages/en/notifications.json'
import ar from '@/i18n/messages/ar/notifications.json'
import { formatNotificationBody, formatNotificationTitle } from './notification-text'

function translatorFor(locale: 'en' | 'ar') {
  const messages = { notifications: locale === 'en' ? en : ar }
  const t = createTranslator({ locale, messages, namespace: 'notifications' })
  return (key: string, values?: Record<string, string | number>) =>
    t(key as Parameters<typeof t>[0], values)
}

const base = { title: 'English fallback', body: null as string | null }

describe('notification text', () => {
  it('renders every notification type from i18n, not the raw key', () => {
    const cases = [
      { type: 'lesson.new', data: { mosque_name: 'Masjid Al-Noor', title: 'Tafsir' } },
      { type: 'post.new', data: { mosque_name: 'Masjid Al-Noor', title: 'Iftar' } },
      { type: 'recording.new', data: { series_title: 'Tafsir', title: 'Session 3' } },
      { type: 'progress.new', data: { student_name: 'Yusuf' } },
      { type: 'message.new', data: { student_name: 'Yusuf' } },
    ]

    for (const locale of ['en', 'ar'] as const) {
      const t = translatorFor(locale)
      for (const c of cases) {
        const text = formatNotificationTitle({ ...base, ...c }, t)
        expect(text).not.toContain('notifications.')
        expect(text).not.toContain('types.')
        expect(text).not.toBe(base.title)
      }
    }
  })

  it('formats the English lesson title with the mosque name', () => {
    const t = translatorFor('en')
    expect(
      formatNotificationTitle(
        { ...base, type: 'lesson.new', data: { mosque_name: 'Masjid Al-Noor' } },
        t,
      ),
    ).toBe('New lesson at Masjid Al-Noor')
  })

  it('falls back to the stored title when data is missing', () => {
    const t = translatorFor('ar')
    expect(formatNotificationTitle({ ...base, type: 'lesson.new', data: {} }, t)).toBe(
      'English fallback',
    )
  })

  it('uses the lesson title as the body', () => {
    expect(
      formatNotificationBody({ type: 'lesson.new', body: 'x', data: { title: 'Tafsir' } }),
    ).toBe('Tafsir')
  })
})
