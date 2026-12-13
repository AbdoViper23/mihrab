import { describe, expect, it } from 'vitest'
import { buildDiscoverHref, hasAnyFilter, parseDiscoverParams } from './params'

describe('parseDiscoverParams', () => {
  it('reads valid filters', () => {
    expect(
      parseDiscoverParams({ q: ' yusuf ', topic: 'tafsir', day: '4', audience: 'women' }),
    ).toEqual({
      query: 'yusuf',
      topic: 'tafsir',
      day: 4,
      audience: 'women',
      lat: null,
      lng: null,
      locationFallback: false,
    })
  })

  it('ignores invalid values', () => {
    const state = parseDiscoverParams({ topic: 'cooking', day: '9', audience: 'aliens', lat: '200', lng: '31' })
    expect(state.topic).toBeNull()
    expect(state.day).toBeNull()
    expect(state.audience).toBeNull()
    expect(state.lat).toBeNull()
    expect(state.lng).toBeNull()
    expect(hasAnyFilter(state)).toBe(false)
  })

  it('needs both coordinates, and reads the Cairo fallback flag', () => {
    expect(parseDiscoverParams({ lat: '30.0444' }).lat).toBeNull()
    const s = parseDiscoverParams({ lat: '30.0444', lng: '31.2357', loc: 'cairo' })
    expect([s.lat, s.lng, s.locationFallback]).toEqual([30.0444, 31.2357, true])
  })
})

describe('buildDiscoverHref', () => {
  const empty = parseDiscoverParams({})

  it('is /explore with no filters', () => {
    expect(buildDiscoverHref(empty)).toBe('/explore')
  })

  it('round-trips the param contract', () => {
    const state = parseDiscoverParams({ topic: 'tafsir', day: '4' })
    expect(buildDiscoverHref(state)).toBe('/explore?topic=tafsir&day=4')
    expect(buildDiscoverHref(state, { day: null })).toBe('/explore?topic=tafsir')
    expect(buildDiscoverHref(state, { day: 0 })).toBe('/explore?topic=tafsir&day=0')
  })

  it('writes coordinates with 4 decimals and the fallback flag', () => {
    expect(
      buildDiscoverHref(empty, { lat: 30.04441234, lng: 31.2357, locationFallback: true }),
    ).toBe('/explore?lat=30.0444&lng=31.2357&loc=cairo')
  })
})
