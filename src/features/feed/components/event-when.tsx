'use client'

import { useSyncExternalStore } from 'react'
import { useLocale } from 'next-intl'

const noop = () => () => {}

/**
 * The event's date tile and "Saturday · 05:30" line, in the viewer's time zone.
 * The server renders UTC (it can't know the viewer's zone); the client re-renders with
 * the local zone right after hydration, so there is no hydration mismatch.
 */
export function EventWhen({
  startsAt,
  title,
}: {
  startsAt: string
  title: React.ReactNode
}) {
  const locale = useLocale()
  const isClient = useSyncExternalStore(noop, () => true, () => false)
  const date = new Date(startsAt)
  const timeZone = isClient ? undefined : 'UTC'

  const month = new Intl.DateTimeFormat(locale, { month: 'short', timeZone }).format(date)
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric', timeZone }).format(date)
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone }).format(date)
  const time = new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  }).format(date)

  return (
    <div className="grid grid-cols-[64px_minmax(0,1fr)] items-start gap-3.5">
      <div
        aria-hidden="true"
        className="grid size-16 place-content-center rounded-[8px] bg-ink text-center leading-[1.1] text-white"
      >
        <span className="text-[12px] font-medium text-white/80">{month}</span>
        <span className="mt-0.5 text-[24px] font-semibold tracking-[-0.02em] [html[lang=ar]_&]:tracking-normal">
          {day}
        </span>
      </div>
      <div className="min-w-0">
        {title}
        <p className="mt-0.5 text-meta text-ink-2">
          <time dateTime={startsAt}>
            {weekday} · {time}
          </time>
        </p>
      </div>
    </div>
  )
}
