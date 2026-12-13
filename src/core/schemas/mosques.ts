import { z } from 'zod'
import { isValidTimeZone } from '@/core/schedule'

const timezoneField = z
  .string()
  .trim()
  .min(1, 'Timezone is required')
  .max(100)
  .refine((v) => isValidTimeZone(v), {
    message: 'Unknown timezone. Use an IANA name such as Africa/Cairo or Europe/London',
  })

const optionalTrimmedString = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null))

const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .optional()
  .refine((v) => !v || /^https?:\/\/.+/i.test(v), {
    message: 'URL must start with http:// or https://',
  })
  .transform((v) => (v && v.length > 0 ? v : null))

const optionalCountryCode = z
  .string()
  .trim()
  .optional()
  .refine((v) => !v || /^[A-Za-z]{2}$/.test(v), {
    message: 'Country code must be 2 letters (e.g. EG, GB, CA)',
  })
  .transform((v) => (v && v.length === 2 ? v.toUpperCase() : null))

export const createMosqueSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Mosque name must be at least 2 characters')
    .max(160, 'Mosque name must be at most 160 characters'),
  description: optionalTrimmedString(2000),
  address: optionalTrimmedString(300),
  city: optionalTrimmedString(120),
  country_code: optionalCountryCode,
  timezone: timezoneField,
  lat: z
    .number({ message: 'Latitude must be a number' })
    .min(-90, 'Latitude must be between -90 and 90')
    .max(90, 'Latitude must be between -90 and 90'),
  lng: z
    .number({ message: 'Longitude must be a number' })
    .min(-180, 'Longitude must be between -180 and 180')
    .max(180, 'Longitude must be between -180 and 180'),
})

export const updateMosqueInfoSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Mosque name must be at least 2 characters')
    .max(160, 'Mosque name must be at most 160 characters'),
  description: optionalTrimmedString(2000),
  address: optionalTrimmedString(300),
  city: optionalTrimmedString(120),
  country_code: optionalCountryCode,
  timezone: timezoneField,
  lat: z
    .number({ message: 'Latitude must be a number' })
    .min(-90, 'Latitude must be between -90 and 90')
    .max(90, 'Latitude must be between -90 and 90'),
  lng: z
    .number({ message: 'Longitude must be a number' })
    .min(-180, 'Longitude must be between -180 and 180')
    .max(180, 'Longitude must be between -180 and 180'),
  phone: optionalTrimmedString(60),
  website: optionalUrl,
  whatsapp_url: optionalUrl,
  cover_url: optionalUrl,
})

export const claimMosqueSchema = z.object({
  mosque_id: z.string().uuid('Invalid mosque ID'),
  message: optionalTrimmedString(1000),
})

export const addMosqueAdminSchema = z.object({
  mosque_id: z.string().uuid('Invalid mosque ID'),
  email: z.string().trim().email('Please enter a valid email address'),
})

export type CreateMosqueInput = z.input<typeof createMosqueSchema>
export type CreateMosqueValues = z.output<typeof createMosqueSchema>
export type UpdateMosqueInfoInput = z.input<typeof updateMosqueInfoSchema>
export type UpdateMosqueInfoValues = z.output<typeof updateMosqueInfoSchema>
export type ClaimMosqueInput = z.input<typeof claimMosqueSchema>
export type AddMosqueAdminInput = z.input<typeof addMosqueAdminSchema>
