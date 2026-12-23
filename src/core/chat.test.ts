import { describe, expect, it } from 'vitest'
import { badgeCount, firstUnreadId, groupChatMessages, messagePreview, splitByDay } from './chat'

const day = (iso: string) => iso.slice(0, 10)
const m = (id: string, authorId: string, createdAt: string) => ({ id, authorId, createdAt })

describe('groupChatMessages', () => {
  it('groups one sender within 5 minutes; breaks on sender, gap and day', () => {
    const msgs = [
      m('1', 'a', '2026-12-20T10:00:00Z'),
      m('2', 'a', '2026-12-20T10:03:00Z'), // same run
      m('3', 'b', '2026-12-20T10:04:00Z'), // new sender
      m('4', 'b', '2026-12-20T10:30:00Z'), // gap
      m('5', 'b', '2026-12-21T10:31:00Z'), // new day
    ]
    expect(groupChatMessages(msgs, day)).toEqual([
      { firstOfGroup: true, lastOfGroup: false },
      { firstOfGroup: false, lastOfGroup: true },
      { firstOfGroup: true, lastOfGroup: true },
      { firstOfGroup: true, lastOfGroup: true },
      { firstOfGroup: true, lastOfGroup: true },
    ])
  })
})

describe('splitByDay', () => {
  it('keeps order and original indexes', () => {
    const days = splitByDay(
      [m('1', 'a', '2026-12-20T10:00:00Z'), m('2', 'a', '2026-12-20T11:00:00Z'), m('3', 'a', '2026-12-21T09:00:00Z')],
      day,
    )
    expect(days.map((d) => [d.key, d.items.map((i) => i.index)])).toEqual([
      ['2026-12-20', [0, 1]],
      ['2026-12-21', [2]],
    ])
  })
})

describe('firstUnreadId', () => {
  const msgs = [
    m('1', 'a', '2026-12-20T10:00:00Z'),
    m('2', 'me', '2026-12-20T11:00:00Z'),
    m('3', 'a', '2026-12-20T12:00:00Z'),
  ]
  it('is the first message from someone else after the pointer', () => {
    expect(firstUnreadId(msgs, '2026-12-20T10:30:00Z', 'me')).toBe('3')
  })
  it('is null with no pointer or nothing new', () => {
    expect(firstUnreadId(msgs, null, 'me')).toBeNull()
    expect(firstUnreadId(msgs, '2026-12-20T13:00:00Z', 'me')).toBeNull()
  })
})

describe('previews and badges', () => {
  it('flattens and cuts previews without splitting characters', () => {
    expect(messagePreview('  Salam\n\n  all  ')).toBe('Salam all')
    expect(messagePreview('🤲🤲🤲🤲', 3)).toBe('🤲🤲…')
  })
  it('caps badges and hides zero', () => {
    expect(badgeCount(0)).toBeNull()
    expect(badgeCount(7)).toBe('7')
    expect(badgeCount(140)).toBe('99+')
  })
})
