import { describe, expect, it } from 'vitest'
import { mosqueMonogram } from './monogram'

describe('mosqueMonogram', () => {
  it('uses the last two meaningful Latin words', () => {
    expect(mosqueMonogram('Masjid Al-Noor')).toBe('AN')
    expect(mosqueMonogram('Masjid Al-Rahmah')).toBe('AR')
    expect(mosqueMonogram('East London Mosque')).toBe('EL')
    expect(mosqueMonogram('Islamic Centre of Toronto')).toBe('CT')
  })

  it('uses two letters of a single word', () => {
    expect(mosqueMonogram('Mosque Baitul')).toBe('BA')
  })

  it('uses one Arabic letter without the article', () => {
    expect(mosqueMonogram('مسجد النور')).toBe('ن')
    expect(mosqueMonogram('مسجد الرحمة')).toBe('ر')
    expect(mosqueMonogram('مسجد الهدى')).toBe('هـ')
    expect(mosqueMonogram('جامع عمرو بن العاص')).toBe('ع')
  })

  it('never returns an empty string', () => {
    expect(mosqueMonogram('')).toBe('•')
    expect(mosqueMonogram('  ')).toBe('•')
    expect(mosqueMonogram('Masjid')).toBe('MA')
  })
})
