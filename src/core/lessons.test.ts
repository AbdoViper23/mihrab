import { describe, expect, it } from 'vitest'
import { buildWhatsAppShareUrl, extractYouTubeId, getYouTubeEmbedUrl } from './lessons'

describe('YouTube helpers', () => {
  it('extracts video IDs from standard, short, embed, shorts, and live URLs', () => {
    expect(extractYouTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(extractYouTubeId('https://youtu.be/dQw4w9WgXcQ?t=42')).toBe('dQw4w9WgXcQ')
    expect(extractYouTubeId('https://www.youtube.com/embed/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(extractYouTubeId('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(extractYouTubeId('https://www.youtube.com/live/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
  })

  it('returns youtube-nocookie embed URL and null for non-YouTube URLs', () => {
    expect(getYouTubeEmbedUrl('https://youtu.be/dQw4w9WgXcQ')).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    )
    expect(getYouTubeEmbedUrl('https://soundcloud.com/example/track')).toBeNull()
    expect(getYouTubeEmbedUrl('not-a-url')).toBeNull()
  })
})

describe('buildWhatsAppShareUrl', () => {
  it('builds a properly encoded wa.me URL with text and absolute URL', () => {
    const url = buildWhatsAppShareUrl(
      'Tafsir of Surah Yusuf · Thu 19:30 (Cairo time)',
      'https://mihrab.replit.app/lessons/abc-123',
    )
    expect(url.startsWith('https://wa.me/?text=')).toBe(true)
    const decoded = decodeURIComponent(url.replace('https://wa.me/?text=', ''))
    expect(decoded).toBe(
      'Tafsir of Surah Yusuf · Thu 19:30 (Cairo time)\nhttps://mihrab.replit.app/lessons/abc-123',
    )
  })
})
