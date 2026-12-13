import { describe, expect, it } from 'vitest'
import {
  addMosqueAdminSchema,
  claimMosqueSchema,
  createMosqueSchema,
  updateMosqueInfoSchema,
} from './mosques'

describe('mosque schemas', () => {
  it('validates createMosqueSchema and normalizes country code', () => {
    const res = createMosqueSchema.safeParse({
      name: 'Masjid Al-Noor',
      description: '  Community mosque  ',
      address: '123 Main St',
      city: 'Cairo',
      country_code: 'eg',
      timezone: 'Africa/Cairo',
      lat: 30.0444,
      lng: 31.2357,
    })

    expect(res.success).toBe(true)
    if (res.success) {
      expect(res.data.country_code).toBe('EG')
      expect(res.data.description).toBe('Community mosque')
    }
  })

  it('rejects invalid coordinates and country code', () => {
    const res = createMosqueSchema.safeParse({
      name: 'M',
      country_code: 'EGY',
      timezone: 'UTC',
      lat: 120,
      lng: -200,
    })
    expect(res.success).toBe(false)
  })

  it('validates updateMosqueInfoSchema URLs', () => {
    const ok = updateMosqueInfoSchema.safeParse({
      name: 'Masjid Al-Noor',
      timezone: 'Africa/Cairo',
      lat: 30.04,
      lng: 31.23,
      website: 'https://al-noor.example',
      whatsapp_url: '',
      phone: '+20 100 000 0000',
    })
    expect(ok.success).toBe(true)

    const bad = updateMosqueInfoSchema.safeParse({
      name: 'Masjid Al-Noor',
      timezone: 'Africa/Cairo',
      lat: 30.04,
      lng: 31.23,
      website: 'javascript:alert(1)',
    })
    expect(bad.success).toBe(false)
  })

  it('validates claimMosqueSchema and addMosqueAdminSchema', () => {
    const uuid = '11111111-1111-4111-8111-111111111111'
    expect(claimMosqueSchema.safeParse({ mosque_id: uuid, message: 'Imam here' }).success).toBe(
      true,
    )
    expect(
      addMosqueAdminSchema.safeParse({ mosque_id: uuid, email: 'admin@mihrab.demo' }).success,
    ).toBe(true)
    expect(addMosqueAdminSchema.safeParse({ mosque_id: uuid, email: 'not-an-email' }).success).toBe(
      false,
    )
  })

  it('rejects a hand-typed timezone that is not an IANA zone', () => {
    const res = createMosqueSchema.safeParse({
      name: 'Masjid Al-Noor',
      timezone: 'Cairo',
      lat: 30.0444,
      lng: 31.2357,
    })
    expect(res.success).toBe(false)
  })
})
