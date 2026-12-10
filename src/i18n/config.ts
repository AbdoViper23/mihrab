export const locales = ['en', 'ar'] as const
export type Locale = (typeof locales)[number]

export const defaultLocale: Locale = 'en'
export const LOCALE_COOKIE = 'NEXT_LOCALE'

export function isValidLocale(value: string | undefined): value is Locale {
  return value === 'en' || value === 'ar'
}
