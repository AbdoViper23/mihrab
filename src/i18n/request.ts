import fs from 'node:fs'
import path from 'node:path'
import { cookies } from 'next/headers'
import { getRequestConfig } from 'next-intl/server'
import { defaultLocale, isValidLocale, LOCALE_COOKIE, type Locale } from './config'

function loadFeatureMessages(locale: Locale): Record<string, Record<string, unknown>> {
  const dir = path.join(process.cwd(), 'src', 'i18n', 'messages', locale)
  const messages: Record<string, Record<string, unknown>> = {}

  if (!fs.existsSync(dir)) return messages

  const files = fs
    .readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .sort()

  for (const file of files) {
    const namespace = file.replace(/\.json$/, '')
    const raw = fs.readFileSync(path.join(dir, file), 'utf8')
    messages[namespace] = JSON.parse(raw) as Record<string, unknown>
  }

  return messages
}

export default getRequestConfig(async () => {
  const cookieStore = await cookies()
  const rawLocale = cookieStore.get(LOCALE_COOKIE)?.value
  const locale: Locale = isValidLocale(rawLocale) ? rawLocale : defaultLocale

  return {
    locale,
    messages: loadFeatureMessages(locale),
  }
})
