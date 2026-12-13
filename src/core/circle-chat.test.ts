import { describe, expect, it, vi } from 'vitest'
import type { DB } from './client'
import { groupReactions, toggleCircleReaction } from './circle-chat'
import {
  ALLOWED_REACTIONS,
  deleteCircleMessageSchema,
  sendCircleMessageSchema,
  toggleCircleReactionSchema,
} from './schemas/circle-chat'

describe('circle chat schemas & helpers', () => {
  it('validates message body and reaction allowlist', () => {
    const validMsg = sendCircleMessageSchema.safeParse({
      circle_id: '11111111-1111-4111-8111-111111111111',
      body: '  Assalamu alaikum  ',
    })
    expect(validMsg.success).toBe(true)
    if (validMsg.success) expect(validMsg.data.body).toBe('Assalamu alaikum')

    const emptyMsg = sendCircleMessageSchema.safeParse({
      circle_id: '11111111-1111-4111-8111-111111111111',
      body: '   ',
    })
    expect(emptyMsg.success).toBe(false)

    const validDelete = deleteCircleMessageSchema.safeParse({
      circle_id: '11111111-1111-4111-8111-111111111111',
      message_id: '22222222-2222-4222-8222-222222222222',
    })
    expect(validDelete.success).toBe(true)

    for (const reaction of ALLOWED_REACTIONS) {
      expect(
        toggleCircleReactionSchema.safeParse({
          circle_id: '11111111-1111-4111-8111-111111111111',
          message_id: '22222222-2222-4222-8222-222222222222',
          reaction,
        }).success,
      ).toBe(true)
    }

    const badEmoji = toggleCircleReactionSchema.safeParse({
      circle_id: '11111111-1111-4111-8111-111111111111',
      message_id: '22222222-2222-4222-8222-222222222222',
      reaction: '🔥',
    })
    expect(badEmoji.success).toBe(false)
  })

  it('groups reactions in fixed order with counts and reactedByMe', () => {
    const grouped = groupReactions(
      [
        { reaction: '🤲', user_id: 'u1' },
        { reaction: '👍', user_id: 'u1' },
        { reaction: '👍', user_id: 'u2' },
        { reaction: '🔥', user_id: 'u3' }, // ignored
      ],
      'u1',
    )

    expect(grouped).toEqual([
      { reaction: '👍', count: 2, reactedByMe: true },
      { reaction: '❤️', count: 0, reactedByMe: false },
      { reaction: '🤲', count: 1, reactedByMe: true },
      { reaction: '✅', count: 0, reactedByMe: false },
    ])
  })

  it('toggles reaction off when existing and on when absent', async () => {
    const delEq3 = vi.fn().mockResolvedValue({ error: null })
    const delEq2 = vi.fn().mockReturnValue({ eq: delEq3 })
    const delEq1 = vi.fn().mockReturnValue({ eq: delEq2 })
    const del = vi.fn().mockReturnValue({ eq: delEq1 })

    const maybeSingleFound = vi.fn().mockResolvedValue({ data: { message_id: 'm1' }, error: null })
    const selEq3 = vi.fn().mockReturnValue({ maybeSingle: maybeSingleFound })
    const selEq2 = vi.fn().mockReturnValue({ eq: selEq3 })
    const selEq1 = vi.fn().mockReturnValue({ eq: selEq2 })
    const select = vi.fn().mockReturnValue({ eq: selEq1 })

    const dbFound = {
      from: vi.fn().mockReturnValue({ select, delete: del }),
    } as unknown as DB

    const resOff = await toggleCircleReaction(dbFound, 'm1', 'u1', '👍')
    expect(resOff).toEqual({ active: false })
    expect(del).toHaveBeenCalled()

    const insert = vi.fn().mockResolvedValue({ error: null })
    const maybeSingleMissing = vi.fn().mockResolvedValue({ data: null, error: null })
    const selEq3b = vi.fn().mockReturnValue({ maybeSingle: maybeSingleMissing })
    const selEq2b = vi.fn().mockReturnValue({ eq: selEq3b })
    const selEq1b = vi.fn().mockReturnValue({ eq: selEq2b })
    const selectB = vi.fn().mockReturnValue({ eq: selEq1b })

    const dbMissing = {
      from: vi.fn().mockReturnValue({ select: selectB, insert }),
    } as unknown as DB

    const resOn = await toggleCircleReaction(dbMissing, 'm1', 'u1', '🤲')
    expect(resOn).toEqual({ active: true })
    expect(insert).toHaveBeenCalledWith({ message_id: 'm1', user_id: 'u1', reaction: '🤲' })
  })
})
