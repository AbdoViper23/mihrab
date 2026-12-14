import { describe, expect, it } from 'vitest'
import { createCircleSchema, updateCircleSchema } from './circles'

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
      heatmap: false,
      heatmap_goal: null,
    })
  })

  it('accepts a learning circle without settings (database defaults apply)', () => {
    const parsed = createCircleSchema.parse({ ...base, type: 'learning' })
    expect(parsed.settings).toBeUndefined()
  })

  it('keeps a friends circle group-chat and heatmap choices, including off', () => {
    const off = createCircleSchema.parse({ ...base, type: 'friends', settings: { chat: false } })
    expect(off.type).toBe('friends')
    expect(off.settings).toEqual({ chat: false, heatmap: false, heatmap_goal: null })

    const on = createCircleSchema.parse({
      ...base,
      type: 'friends',
      settings: { chat: true, heatmap: true, heatmap_goal: '  Read 2 pages daily  ' },
    })
    expect(on.settings).toEqual({
      chat: true,
      heatmap: true,
      heatmap_goal: 'Read 2 pages daily',
    })
  })

  it('does not leak learning settings into a friends circle', () => {
    const parsed = createCircleSchema.parse({
      ...base,
      type: 'friends',
      settings: { chat: false, attendance: true, grades: true },
    })
    expect(parsed.settings).toEqual({ chat: false, heatmap: false, heatmap_goal: null })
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
      heatmap: false,
      heatmap_goal: null,
    })
  })

  it('rejects an unknown circle type', () => {
    expect(createCircleSchema.safeParse({ ...base, type: 'class' }).success).toBe(false)
  })
})

describe('updateCircleSchema', () => {
  it('accepts a learning edit and fills setting defaults', () => {
    const parsed = updateCircleSchema.parse({
      type: 'learning',
      name: '  Kids Hifz  ',
      description: '',
      settings: { grades: true, heatmap: true, heatmap_goal: ' One page a day ' },
    })
    expect(parsed.name).toBe('Kids Hifz')
    expect(parsed.description).toBeNull()
    expect(parsed.settings).toEqual({
      attendance: true,
      progress: true,
      grades: true,
      parent_notes: true,
      heatmap: true,
      heatmap_goal: 'One page a day',
    })
  })

  it('keeps friends settings to friends keys and requires a real name', () => {
    const parsed = updateCircleSchema.parse({
      type: 'friends',
      name: 'Fajr Friends',
      settings: { chat: false, grades: true },
    })
    expect(parsed.settings).toEqual({ chat: false, heatmap: false, heatmap_goal: null })
    expect(updateCircleSchema.safeParse({ type: 'friends', name: 'x', settings: {} }).success).toBe(false)
  })
})
