import { describe, expect, it, vi } from 'vitest'
import type { DB } from './client'
import {
  getMosqueActiveLessons,
  isLessonAudience,
  isLessonTopic,
  mosquesInView,
  nearbyMosques,
  searchLessons,
} from './discover'

describe('discover core helpers', () => {
  it('validates lesson topics and audiences', () => {
    expect(isLessonTopic('tafsir')).toBe(true)
    expect(isLessonTopic('unknown')).toBe(false)
    expect(isLessonAudience('kids')).toBe(true)
    expect(isLessonAudience('other')).toBe(false)
  })

  it('calls search_lessons RPC with normalized filters', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: [{ series_id: 's1' }], error: null })
    const db = { rpc } as unknown as DB

    const rows = await searchLessons(db, {
      query: '  tafsir ',
      topic: 'tafsir',
      day: 4,
      audience: 'everyone',
      lat: 30.0444,
      lng: 31.2357,
      radiusKm: 50,
    })

    expect(rows).toHaveLength(1)
    expect(rpc).toHaveBeenCalledWith('search_lessons', {
      p_query: 'tafsir',
      p_topic: 'tafsir',
      p_day: 4,
      p_audience: 'everyone',
      p_lat: 30.0444,
      p_lng: 31.2357,
      p_radius_km: 50,
      p_limit: undefined,
    })
  })

  it('queries mosques within viewport bbox and caps limit at 300', async () => {
    const chain = {
      select: vi.fn().mockReturnThis(),
      gte: vi.fn().mockReturnThis(),
      lte: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({ data: [{ id: 'm1' }], error: null }),
    }
    const db = { from: vi.fn().mockReturnValue(chain) } as unknown as DB

    const rows = await mosquesInView(
      db,
      { south: 29.9, west: 31.1, north: 30.2, east: 31.4 },
      999,
    )

    expect(rows).toHaveLength(1)
    expect(db.from).toHaveBeenCalledWith('mosques')
    expect(chain.gte).toHaveBeenCalledWith('lat', 29.9)
    expect(chain.lte).toHaveBeenCalledWith('lat', 30.2)
    expect(chain.gte).toHaveBeenCalledWith('lng', 31.1)
    expect(chain.lte).toHaveBeenCalledWith('lng', 31.4)
    expect(chain.limit).toHaveBeenCalledWith(300)
  })

  it('calls nearby_mosques RPC', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: [{ id: 'm1', distance_km: 1.2 }], error: null })
    const db = { rpc } as unknown as DB

    const rows = await nearbyMosques(db, 30.0444, 31.2357, 15, 20)

    expect(rows).toHaveLength(1)
    expect(rpc).toHaveBeenCalledWith('nearby_mosques', {
      p_lat: 30.0444,
      p_lng: 31.2357,
      p_radius_km: 15,
      p_limit: 20,
    })
  })

  it('fetches active lessons for a mosque', async () => {
    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({ data: [{ id: 's1' }], error: null }),
    }
    const db = { from: vi.fn().mockReturnValue(chain) } as unknown as DB

    const rows = await getMosqueActiveLessons(db, 'mosque-1')

    expect(rows).toHaveLength(1)
    expect(db.from).toHaveBeenCalledWith('lesson_series')
    expect(chain.eq).toHaveBeenCalledWith('mosque_id', 'mosque-1')
    expect(chain.eq).toHaveBeenCalledWith('is_active', true)
  })
})
