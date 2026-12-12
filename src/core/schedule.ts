import { TZDate } from '@date-fns/tz'
import { addDays, differenceInCalendarDays, differenceInHours, differenceInMinutes } from 'date-fns'

export interface ScheduleSeries {
  recurrence: 'weekly' | 'once'
  days_of_week: number[] // 0 = Sunday ... 6 = Saturday
  start_time: string // 'HH:MM' or 'HH:MM:SS' local to mosqueTimezone
  starts_on?: string | null // 'YYYY-MM-DD'
  ends_on?: string | null // 'YYYY-MM-DD'
}

export interface NextOccurrencesOptions {
  from?: Date
  count?: number
}

export interface FormatOccurrenceOptions {
  now?: Date
  locale?: string
}

function parseTime(startTime: string): { hours: number; minutes: number; seconds: number } {
  const parts = startTime.split(':').map((p) => Number.parseInt(p, 10))
  return {
    hours: Number.isFinite(parts[0]) ? parts[0] : 0,
    minutes: Number.isFinite(parts[1]) ? parts[1] : 0,
    seconds: Number.isFinite(parts[2]) ? parts[2] : 0,
  }
}

function parseIsoDate(isoDate: string): { year: number; month: number; day: number } {
  const [y, m, d] = isoDate.split('-').map((p) => Number.parseInt(p, 10))
  return { year: y, month: m, day: d }
}

function compareYmd(
  a: { year: number; month: number; day: number },
  b: { year: number; month: number; day: number },
): number {
  if (a.year !== b.year) return a.year - b.year
  if (a.month !== b.month) return a.month - b.month
  return a.day - b.day
}

function makeInstantInTz(
  year: number,
  month: number,
  day: number,
  hours: number,
  minutes: number,
  seconds: number,
  tz: string,
): Date {
  const zoned = new TZDate(year, month - 1, day, hours, minutes, seconds, tz)
  return new Date(zoned.getTime())
}

/**
 * Computes the next upcoming occurrences of a lesson series as real UTC Date instants.
 * Times are interpreted as local wall-clock time in `mosqueTimezone`.
 */
export function nextOccurrences(
  series: ScheduleSeries,
  mosqueTimezone: string,
  opts?: NextOccurrencesOptions,
): Date[] {
  const from = opts?.from ?? new Date()
  const count = opts?.count ?? 3
  if (count <= 0) return []

  const { hours, minutes, seconds } = parseTime(series.start_time)

  if (series.recurrence === 'once') {
    if (!series.starts_on) return []
    const { year, month, day } = parseIsoDate(series.starts_on)
    const instant = makeInstantInTz(year, month, day, hours, minutes, seconds, mosqueTimezone)
    return instant.getTime() >= from.getTime() ? [instant] : []
  }

  // Weekly recurrence
  const validDays = new Set(series.days_of_week.filter((d) => d >= 0 && d <= 6))
  if (validDays.size === 0) return []

  const fromInMosque = new TZDate(from.getTime(), mosqueTimezone)
  const fromYmd = {
    year: fromInMosque.getFullYear(),
    month: fromInMosque.getMonth() + 1,
    day: fromInMosque.getDate(),
  }

  const startsOnYmd = series.starts_on ? parseIsoDate(series.starts_on) : null
  const endsOnYmd = series.ends_on ? parseIsoDate(series.ends_on) : null

  const cursorStartYmd =
    startsOnYmd && compareYmd(startsOnYmd, fromYmd) > 0 ? startsOnYmd : fromYmd

  if (endsOnYmd && compareYmd(cursorStartYmd, endsOnYmd) > 0) {
    return []
  }

  // Walk day-by-day using a noon anchor in the mosque timezone to avoid DST midnight edge cases
  let cursor = new TZDate(
    cursorStartYmd.year,
    cursorStartYmd.month - 1,
    cursorStartYmd.day,
    12,
    0,
    0,
    mosqueTimezone,
  )

  const results: Date[] = []
  const maxDays = 366

  for (let i = 0; i < maxDays && results.length < count; i++) {
    const ymd = {
      year: cursor.getFullYear(),
      month: cursor.getMonth() + 1,
      day: cursor.getDate(),
    }

    if (endsOnYmd && compareYmd(ymd, endsOnYmd) > 0) {
      break
    }

    if (validDays.has(cursor.getDay())) {
      const instant = makeInstantInTz(
        ymd.year,
        ymd.month,
        ymd.day,
        hours,
        minutes,
        seconds,
        mosqueTimezone,
      )
      if (instant.getTime() >= from.getTime()) {
        results.push(instant)
      }
    }

    cursor = addDays(cursor, 1)
  }

  return results
}

function tzCityLabel(tz: string): string {
  const segment = tz.split('/').pop() ?? tz
  return segment.replace(/_/g, ' ')
}

function formatRelative(date: Date, now: Date, viewerTz: string, locale: string): string {
  const dateInViewer = new TZDate(date.getTime(), viewerTz)
  const nowInViewer = new TZDate(now.getTime(), viewerTz)
  const calDays = differenceInCalendarDays(dateInViewer, nowInViewer)
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })

  if (calDays === 0) {
    const diffMinutes = differenceInMinutes(date, now)
    if (diffMinutes >= 0 && diffMinutes < 60) {
      return diffMinutes <= 1 ? rtf.format(0, 'minute') : rtf.format(diffMinutes, 'minute')
    }
    const diffHours = differenceInHours(date, now)
    if (diffHours > 0 && diffHours < 24) {
      return rtf.format(diffHours, 'hour')
    }
    return rtf.format(0, 'day')
  }

  return rtf.format(calDays, 'day')
}

/**
 * Formats an occurrence instant in the viewer's timezone, clarifying timezone and relative time.
 * Example: "Thu 19:30 (Cairo time) · in 2 days"
 */
export function formatOccurrence(
  date: Date,
  viewerTz: string,
  mosqueTz: string,
  opts?: FormatOccurrenceOptions,
): string {
  const now = opts?.now ?? new Date()
  const locale = opts?.locale ?? 'en'

  const weekday = new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    timeZone: viewerTz,
  }).format(date)

  const viewerTime = new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: viewerTz,
  }).format(date)

  const relative = formatRelative(date, now, viewerTz, locale)
  const viewerCity = tzCityLabel(viewerTz)

  if (viewerTz === mosqueTz) {
    const tzLabel = locale.startsWith('ar')
      ? `توقيت ${viewerCity}`
      : `${viewerCity} time`
    return `${weekday} ${viewerTime} (${tzLabel}) · ${relative}`
  }

  const mosqueTime = new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: mosqueTz,
  }).format(date)
  const mosqueCity = tzCityLabel(mosqueTz)
  const tzLabel = locale.startsWith('ar')
    ? `توقيت ${viewerCity} · ${mosqueTime} ${mosqueCity}`
    : `${viewerCity} time · ${mosqueTime} ${mosqueCity}`

  return `${weekday} ${viewerTime} (${tzLabel}) · ${relative}`
}
