import { describe, expect, it } from 'vitest'
import { createCircleSchema } from './circles'

const base = { name: 'Kids Hifz', description: null, mosque_id: null, listed: false }

describe('createCircleSchema settings by circle type', () => {
  it('accepts a learning circle with its four settings', () => {
    const parsed = createCircleSchema.parse({
      ...base,
      type: 'learning',
      settings: { attendance: false, progress: true, grades: true, parent_notes: false },
    })
    expect(parsed.type).toBe('learning')
    expect(parsed.settings).toEqual({
      attendance: false,
      progress: true,
      grades: true,
      parent_notes: false,
    })
  })

  it('accepts a learning circle without settings (database defaults apply)', () => {
    const parsed = createCircleSchema.parse({ ...base, type: 'learning' })
    expect(parsed.settings).toBeUndefined()
  })

  it('keeps a friends circle group-chat choice, including off', () => {
    const off = createCircleSchema.parse({ ...base, type: 'friends', settings: { chat: false } })
    expect(off.type).toBe('friends')
    expect(off.settings).toEqual({ chat: false })

    const on = createCircleSchema.parse({ ...base, type: 'friends', settings: { chat: true } })
    expect(on.settings).toEqual({ chat: true })
  })

  it('does not leak learning settings into a friends circle', () => {
    const parsed = createCircleSchema.parse({
      ...base,
      type: 'friends',
      settings: { chat: false, attendance: true, grades: true },
    })
    expect(parsed.settings).toEqual({ chat: false })
  })

  it('does not read friends settings as learning settings', () => {
    const parsed = createCircleSchema.parse({
      ...base,
      type: 'learning',
      settings: { chat: false },
    })
    // Learning settings fall back to their defaults; `chat` is not a learning setting.
    expect(parsed.settings).toEqual({
      attendance: true,
      progress: true,
      grades: false,
      parent_notes: true,
    })
  })

  it('rejects an unknown circle type', () => {
    expect(createCircleSchema.safeParse({ ...base, type: 'class' }).success).toBe(false)
  })
})
