'use client'

import { useEffect, useMemo, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Calendar, Clock } from 'lucide-react'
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
    return <p className="text-sm text-muted-foreground">{t('empty')}</p>
  }

  return (
    <div className="flex flex-col gap-2.5">
      <ul className="flex flex-col gap-2">
        {dates.map((iso) => {
          const date = new Date(iso)
          const dateLabel = new Intl.DateTimeFormat(locale, {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            timeZone: viewerTz,
          }).format(date)

          return (
            <li
              key={iso}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-secondary/40 px-3.5 py-2.5 text-sm"
            >
              <span className="inline-flex items-center gap-2 font-medium text-foreground">
                <Calendar className="size-4 shrink-0 text-primary" />
                <span suppressHydrationWarning>{dateLabel}</span>
              </span>
              <span
                className="inline-flex items-center gap-1.5 text-muted-foreground"
                suppressHydrationWarning
              >
                <Clock className="size-3.5 shrink-0" />
                <span>{formatOccurrence(date, viewerTz, mosqueTimezone, { locale })}</span>
              </span>
            </li>
          )
        })}
      </ul>
      <p className="text-xs text-muted-foreground" suppressHydrationWarning>
        {t('viewerTzNote')} ({viewerTz})
      </p>
    </div>
  )
}
