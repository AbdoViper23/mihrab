'use client'

import { useSyncExternalStore } from 'react'
import { useLocale, useTranslations } from 'next-intl'

const noopSubscribe = () => () => {}

/**
 * Inbox-style time: "10:32" today, "Yesterday", a weekday this week, else a short date.
 * Rendered in UTC on the server/hydration, then in the viewer's zone.
 */
export function ChatTime({ iso, className }: { iso: string; className?: string }) {
  const locale = useLocale()
  const t = useTranslations('chat.thread')
  const isClient = useSyncExternalStore(noopSubscribe, () => true, () => false)
  const timeZone = isClient ? undefined : 'UTC'
  const d = new Date(iso)
  const now = new Date()
  const key = (x: Date) =>
    isClient ? `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}` : `${x.getUTCFullYear()}-${x.getUTCMonth()}-${x.getUTCDate()}`
  const days = Math.floor((now.getTime() - d.getTime()) / 86_400_000)
  let text: string
  try {
    if (key(d) === key(now)) {
      text = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone }).format(d)
    } else if (key(d) === key(new Date(now.getTime() - 86_400_000))) {
      text = t('yesterday')
    } else if (days < 6) {
      text = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone }).format(d)
    } else {
      text = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone }).format(d)
    }
  } catch {
    text = iso.slice(0, 10)
  }
  return (
    <time dateTime={iso} className={className} suppressHydrationWarning>
      {text}
    </time>
  )
}
