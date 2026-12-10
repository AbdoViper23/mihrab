'use server'

import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { isValidLocale, LOCALE_COOKIE, type Locale } from './config'

export async function setLocaleAction(locale: Locale): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isValidLocale(locale)) {
    return { ok: false, error: 'Invalid locale' }
  }

  const cookieStore = await cookies()
  cookieStore.set(LOCALE_COOKIE, locale, {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
  })

  revalidatePath('/', 'layout')
  return { ok: true }
}
