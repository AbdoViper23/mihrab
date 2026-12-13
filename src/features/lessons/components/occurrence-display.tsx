'use client'

import { useEffect, useMemo, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { formatOccurrence, nextOccurrences, safeTimeZone, type ScheduleSeries } from '@/core/schedule'

interface OccurrenceTimeProps {
  isoDate: string
  mosqueTimezone: string
  className?: string
}

export function OccurrenceTime({ isoDate, mosqueTimezone, className }: OccurrenceTimeProps) {
  const locale = useLocale()
  const [viewerTz, setViewerTz] = useState<string>(() => safeTimeZone(mosqueTimezone))

  useEffect(() => {
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone
      if (detected) setViewerTz(detected)
    } catch {
      // Keep mosque timezone fallback
    }
  }, [])

  const formatted = useMemo(() => {
    const date = new Date(isoDate)
    return formatOccurrence(date, viewerTz, mosqueTimezone, { locale })
  }, [isoDate, viewerTz, mosqueTimezone, locale])

  return (
    <span className={className} suppressHydrationWarning>
      {formatted}
    </span>
  )
}

interface NextOccurrencesListProps {
  series: ScheduleSeries
  mosqueTimezone: string
  count?: number
  initialIsoDates: string[]
}

export function NextOccurrencesList({
  series,
  mosqueTimezone,
  count = 3,
  initialIsoDates,
}: NextOccurrencesListProps) {
  const locale = useLocale()
  const t = useTranslations('lessons.nextOccurrences')
  const [viewerTz, setViewerTz] = useState<string>(() => safeTimeZone(mosqueTimezone))
  const [dates, setDates] = useState<string[]>(initialIsoDates)

  useEffect(() => {
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone
      if (detected) setViewerTz(detected)
    } catch {
      // Keep mosque timezone fallback
    }
    const computed = nextOccurrences(series, mosqueTimezone, { count }).map((d) =>
      d.toISOString(),
    )
    setDates(computed)
  }, [series, mosqueTimezone, count])

  if (dates.length === 0) {
    return <p className="text-small text-ink-2">{t('empty')}</p>
  }

  return (
    <div className="flex flex-col">
      <ul>
        {dates.map((iso) => {
          const date = new Date(iso)
          const dateLabel = new Intl.DateTimeFormat(locale, {
            weekday: 'long',
            month: 'short',
            day: 'numeric',
            timeZone: viewerTz,
          }).format(date)

          return (
            <li
              key={iso}
              className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b border-line py-2.5 last:border-b-0"
            >
              <span className="text-name font-semibold text-ink" suppressHydrationWarning>
                {dateLabel}
              </span>
              <span className="text-meta text-ink-2" suppressHydrationWarning>
                {formatOccurrence(date, viewerTz, mosqueTimezone, { locale })}
              </span>
            </li>
          )
        })}
      </ul>
      <p className="mt-1 text-meta text-ink-2" suppressHydrationWarning>
        {t('viewerTzNote')} ({viewerTz})
      </p>
    </div>
  )
}
