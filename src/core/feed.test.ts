import { describe, expect, it } from 'vitest'
import { mergeFeed, youtubeThumbnail, type FeedItem } from './feed'

const mosque = { id: 'm1', slug: 'al-noor', name: 'Masjid Al-Noor', city: 'Cairo', status: 'verified', timezone: 'Africa/Cairo' }

function item(kind: FeedItem['kind'], id: string, createdAt: string): FeedItem {
  return { kind, id, createdAt, mosque, title: `${kind} ${id}`, body: null, href: `/x/${id}` }
}

describe('mergeFeed', () => {
  it('sorts newest first across groups', () => {
    const merged = mergeFeed(
      [
        [item('recording', '1', '2026-12-10T10:00:00Z'), item('recording', '2', '2026-12-01T10:00:00Z')],
        [item('lesson', '3', '2026-12-12T08:00:00Z')],
        [item('event', '4', '2026-12-05T08:00:00Z'), item('announcement', '5', '2026-12-11T08:00:00Z')],
      ],
      10,
    )
    expect(merged.map((i) => `${i.kind}:${i.id}`)).toEqual([
      'lesson:3',
      'announcement:5',
      'recording:1',
      'event:4',
      'recording:2',
    ])
  })

  it('dedupes by kind and id, keeping the first one seen', () => {
    const first = { ...item('recording', '1', '2026-12-10T10:00:00Z'), title: 'first' }
    const dupe = { ...item('recording', '1', '2026-12-10T10:00:00Z'), title: 'dupe' }
    const merged = mergeFeed([[first], [dupe, item('lesson', '1', '2026-12-09T10:00:00Z')]], 10)
    expect(merged).toHaveLength(2)
    expect(merged[0].title).toBe('first')
    expect(merged[1].kind).toBe('lesson')
  })

  it('respects the limit', () => {
    const group = Array.from({ length: 8 }, (_, n) =>
      item('recording', String(n), `2026-12-0${n + 1}T10:00:00Z`),
    )
    const merged = mergeFeed([group], 3)
    expect(merged.map((i) => i.id)).toEqual(['7', '6', '5'])
  })

  it('keeps input order for equal timestamps (stable)', () => {
    const t = '2026-12-10T10:00:00Z'
    const merged = mergeFeed([[item('recording', 'a', t)], [item('lesson', 'b', t)]], 10)
    expect(merged.map((i) => i.id)).toEqual(['a', 'b'])
  })
})

describe('youtubeThumbnail', () => {
  it('builds the hqdefault thumbnail for a YouTube URL', () => {
    expect(youtubeThumbnail('https://www.youtube.com/watch?v=-XqlPjTbwME')).toBe(
      'https://i.ytimg.com/vi/-XqlPjTbwME/hqdefault.jpg',
    )
    expect(youtubeThumbnail('https://youtu.be/dQw4w9WgXcQ')).toBe(
      'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
    )
  })

  it('returns null for non-YouTube, malformed or missing URLs', () => {
    expect(youtubeThumbnail('https://example.com/x.mp3')).toBeNull()
    expect(youtubeThumbnail('not a url')).toBeNull()
    expect(youtubeThumbnail(null)).toBeNull()
  })
})
