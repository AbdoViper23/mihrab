import { describe, expect, it, vi } from 'vitest'
import type { DB } from './client'
import {
  acceptInvite,
  createCircle,
  createInvite,
  deleteCircle,
  getInvitePreview,
  updateCircle,
} from './circles'
import { addStudent, renameStudent, removeStudent } from './students'
import { createCircleSchema, createInviteSchema } from './schemas/circles'

describe('circles & students core helpers', () => {
  it('validates createCircleSchema and createInviteSchema', () => {
    const validCircle = createCircleSchema.safeParse({
      type: 'learning',
      name: 'Kids Hifz',
      description: 'Saturday morning',
      mosque_id: null,
      listed: false,
    })
    expect(validCircle.success).toBe(true)

    const badParentInvite = createInviteSchema.safeParse({
      circle_id: '11111111-1111-4111-8111-111111111111',
      role: 'parent',
    })
    expect(badParentInvite.success).toBe(false)

    const goodParentInvite = createInviteSchema.safeParse({
      circle_id: '11111111-1111-4111-8111-111111111111',
      role: 'parent',
      student_id: '22222222-2222-4222-8222-222222222222',
    })
    expect(goodParentInvite.success).toBe(true)
  })

  it('calls create_circle RPC', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: { id: 'c1', name: 'Kids Hifz' }, error: null })
    const db = { rpc } as unknown as DB

    const circle = await createCircle(db, {
      type: 'learning',
      name: 'Kids Hifz',
      description: null,
      mosque_id: null,
      listed: false,
      settings: {
        attendance: true,
        progress: true,
        grades: false,
        parent_notes: true,
        heatmap: true,
        heatmap_goal: 'Read 2 pages daily',
      },
    })

    expect(circle.id).toBe('c1')
    expect(rpc).toHaveBeenCalledWith('create_circle', {
      p_type: 'learning',
      p_name: 'Kids Hifz',
      p_description: undefined,
      p_mosque: undefined,
      p_settings: {
        attendance: true,
        progress: true,
        grades: false,
        parent_notes: true,
        heatmap: true,
        heatmap_goal: 'Read 2 pages daily',
      },
      p_listed: false,
    })
  })

  it('passes a friends circle group-chat and heatmap setting to create_circle', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: { id: 'c2', name: 'Quran buddies' }, error: null })
    const db = { rpc } as unknown as DB

    await createCircle(db, {
      type: 'friends',
      name: 'Quran buddies',
      description: null,
      mosque_id: null,
      listed: false,
      settings: { chat: false, heatmap: false, heatmap_goal: null },
    })

    expect(rpc).toHaveBeenCalledWith('create_circle', {
      p_type: 'friends',
      p_name: 'Quran buddies',
      p_description: undefined,
      p_mosque: undefined,
      p_settings: { chat: false, habit: null, heatmap: false, heatmap_goal: null },
      p_listed: false,
    })
  })

  it('calls invite_preview and accept_invite RPCs', async () => {
    const rpc = vi
      .fn()
      .mockResolvedValueOnce({
        data: [{ circle_id: 'c1', circle_name: 'Kids Hifz', role: 'parent', student_name: 'Ali', expired: false, used: false }],
        error: null,
      })
      .mockResolvedValueOnce({ data: 'c1', error: null })
    const db = { rpc } as unknown as DB

    const preview = await getInvitePreview(db, '  abc123  ')
    expect(preview?.student_name).toBe('Ali')
    expect(rpc).toHaveBeenNthCalledWith(1, 'invite_preview', { p_code: 'abc123' })

    const circleId = await acceptInvite(db, 'abc123')
    expect(circleId).toBe('c1')
    expect(rpc).toHaveBeenNthCalledWith(2, 'accept_invite', { p_code: 'abc123' })
  })

  it('creates an invite and manages students', async () => {
    const single = vi.fn().mockResolvedValue({ data: { code: 'xyz123456789' }, error: null })
    const select = vi.fn().mockReturnValue({ single })
    const insert = vi.fn().mockReturnValue({ select })
    const updateEq = vi.fn().mockReturnValue({ select })
    const update = vi.fn().mockReturnValue({ eq: updateEq })
    const deleteEq = vi.fn().mockResolvedValue({ error: null })
    const del = vi.fn().mockReturnValue({ eq: deleteEq })

    const db = {
      from: vi.fn().mockReturnValue({ insert, update, delete: del }),
    } as unknown as DB

    const inv = await createInvite(db, {
      circle_id: '11111111-1111-4111-8111-111111111111',
      role: 'parent',
      student_id: '22222222-2222-4222-8222-222222222222',
    })
    expect(inv.code).toBe('xyz123456789')

    await addStudent(db, '11111111-1111-4111-8111-111111111111', '  Ali  ')
    expect(insert).toHaveBeenLastCalledWith({
      circle_id: '11111111-1111-4111-8111-111111111111',
      display_name: 'Ali',
    })

    await renameStudent(db, '22222222-2222-4222-8222-222222222222', 'Ali Ahmad')
    expect(update).toHaveBeenCalledWith({ display_name: 'Ali Ahmad' })

    await removeStudent(db, '22222222-2222-4222-8222-222222222222')
    expect(deleteEq).toHaveBeenCalledWith('id', '22222222-2222-4222-8222-222222222222')
  })
})

describe('editing and deleting a circle', () => {
  function chain(result: { data: unknown; error: unknown }) {
    const calls: Record<string, unknown[]> = {}
    const builder: Record<string, unknown> = {}
    for (const m of ['update', 'delete', 'eq', 'select']) {
      builder[m] = vi.fn((...args: unknown[]) => {
        calls[m] = args
        return m === 'select' ? Promise.resolve(result) : builder
      })
    }
    const from = vi.fn(() => builder)
    return { db: { from } as unknown as DB, calls, from }
  }

  it('updates name, description and the whole settings object (friends keep habit: null)', async () => {
    const { db, calls, from } = chain({ data: [{ id: 'c1' }], error: null })
    await updateCircle(db, 'c1', {
      type: 'friends',
      name: 'Fajr Friends',
      description: null,
      settings: { chat: false, heatmap: true, heatmap_goal: 'One page' },
    })
    expect(from).toHaveBeenCalledWith('circles')
    expect(calls.update?.[0]).toEqual({
      name: 'Fajr Friends',
      description: null,
      settings: { chat: false, habit: null, heatmap: true, heatmap_goal: 'One page' },
    })
    expect(calls.eq).toEqual(['id', 'c1'])
  })

  it('treats a silent RLS refusal (no row changed) as an error', async () => {
    const { db } = chain({ data: [], error: null })
    await expect(
      updateCircle(db, 'c1', {
        type: 'learning',
        name: 'Kids Hifz',
        description: null,
        settings: {
          attendance: true,
          progress: true,
          grades: false,
          parent_notes: true,
          heatmap: false,
          heatmap_goal: null,
        },
      }),
    ).rejects.toThrow(/not allowed/i)
    await expect(deleteCircle(chain({ data: [], error: null }).db, 'c1')).rejects.toThrow(/not allowed/i)
  })

  it('deletes by id', async () => {
    const { db, calls } = chain({ data: [{ id: 'c1' }], error: null })
    await deleteCircle(db, 'c1')
    expect(calls.delete).toEqual([])
    expect(calls.eq).toEqual(['id', 'c1'])
  })
})
