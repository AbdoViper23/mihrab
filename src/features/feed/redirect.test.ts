import { describe, expect, it } from 'vitest'
import { discoverRedirectTarget } from './redirect'

describe('discoverRedirectTarget', () => {
  it('sends old discover links to /explore with the same filters', () => {
    expect(discoverRedirectTarget({ topic: 'tafsir', day: '4' })).toBe('/explore?topic=tafsir&day=4')
  })

  it('keeps every discover param, including location and the Cairo fallback flag', () => {
    expect(
      discoverRedirectTarget({
        q: 'yusuf',
        audience: 'women',
        lat: '30.0444',
        lng: '31.2357',
        loc: 'cairo',
      }),
    ).toBe('/explore?q=yusuf&audience=women&lat=30.0444&lng=31.2357&loc=cairo')
  })

  it('encodes values and keeps repeated params', () => {
    expect(discoverRedirectTarget({ q: 'tafsir & fiqh', topic: ['quran', 'tajweed'] })).toBe(
      '/explore?q=tafsir+%26+fiqh&topic=quran&topic=tajweed',
    )
  })

  it('drops home-only params such as feed', () => {
    expect(discoverRedirectTarget({ feed: 'foryou', topic: 'fiqh' })).toBe('/explore?topic=fiqh')
  })

  it('returns null for Home itself', () => {
    expect(discoverRedirectTarget({})).toBeNull()
    expect(discoverRedirectTarget({ feed: 'following' })).toBeNull()
  })

  it('ignores empty discover params', () => {
    expect(discoverRedirectTarget({ q: '', topic: '  ' })).toBeNull()
  })
})
