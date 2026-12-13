import { describe, expect, it } from 'vitest'
import { createPostSchema } from './posts'

describe('createPostSchema', () => {
  it('accepts announcements without dates', () => {
    const res = createPostSchema.safeParse({
      kind: 'announcement',
      title: 'Jumuah prayer times updated',
      body: 'First khutbah starts at 12:30 PM.',
    })
    expect(res.success).toBe(true)
  })

  it('requires starts_at for events and rejects ends_at before starts_at', () => {
    const missingStart = createPostSchema.safeParse({
      kind: 'event',
      title: 'Community Iftar',
    })
    expect(missingStart.success).toBe(false)

    const invalidRange = createPostSchema.safeParse({
      kind: 'event',
      title: 'Community Iftar',
      starts_at: '2026-12-20T18:00:00Z',
      ends_at: '2026-12-20T17:00:00Z',
    })
    expect(invalidRange.success).toBe(false)

    const validEvent = createPostSchema.safeParse({
      kind: 'event',
      title: 'Community Iftar',
      starts_at: '2026-12-20T18:00:00Z',
      ends_at: '2026-12-20T20:00:00Z',
    })
    expect(validEvent.success).toBe(true)
  })

  it('rejects event times without a timezone offset (would be read in server time)', () => {
    const res = createPostSchema.safeParse({
      kind: 'event',
      title: 'Community Iftar',
      starts_at: '2026-12-20T19:00',
    })
    expect(res.success).toBe(false)
  })
})
