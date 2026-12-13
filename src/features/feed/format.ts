import { TZDate } from '@date-fns/tz'
import { safeTimeZone } from '@/core/schedule'

/**
 * Pure display helpers for the feed, Explore and the map sheet. No I/O; `now` and the
 * locale are passed in, so server components render them deterministically.
 */

const PREFIX = /^(?:masjid|masjed|mosque|jamia|jami)\s+|^(?:مسجد|جامع|المسجد)\s+/i

/** "Masjid Al-Noor" → "Al-Noor", "مسجد النور" → "النور" (story labels). */
export function shortMosqueName(name: string): string {
  const trimmed = name.trim()
  const short = trimmed.replace(PREFIX, '').trim()
  return short || trimmed
}

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const WEEK = 7 * DAY

/**
 * Instagram-style age: "now", "5m", "2h", "3d", "2w" in English; Arabic reads better as a
 * phrase ("قبل ساعتين"). Older than 5 weeks → a short date ("Nov 2", "2 نوفمبر").
 */
export function compactAgo(iso: string, now: Date, locale: string): string {
  const time = Date.parse(iso)
  if (Number.isNaN(time)) return ''
  const diff = Math.max(0, now.getTime() - time)
  const arabic = locale.startsWith('ar')

  if (diff < MINUTE) {
    return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(0, 'second')
  }
  if (diff >= 5 * WEEK) {
    const date = new Date(time)
    const sameYear = date.getUTCFullYear() === now.getUTCFullYear()
    return new Intl.DateTimeFormat(locale, {
      month: 'short',
      day: 'numeric',
      year: sameYear ? undefined : 'numeric',
      timeZone: 'UTC',
    }).format(date)
  }

  const [value, unit] =
    diff < HOUR
      ? [Math.floor(diff / MINUTE), 'minute' as const]
      : diff < DAY
        ? [Math.floor(diff / HOUR), 'hour' as const]
        : diff < WEEK
          ? [Math.floor(diff / DAY), 'day' as const]
          : [Math.floor(diff / WEEK), 'week' as const]

  if (arabic) {
    return new Intl.RelativeTimeFormat(locale, { style: 'narrow' }).format(-value, unit)
  }
  return new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'narrow' }).format(value)
}

// 2023-01-01 was a Sunday: day-of-week names come from Intl, not from a hard-coded list.
const SUNDAY_UTC = Date.UTC(2023, 0, 1, 12)

export function weekdayName(dow: number, locale: string, style: 'long' | 'short' = 'long'): string {
  return new Intl.DateTimeFormat(locale, { weekday: style, timeZone: 'UTC' }).format(
    new Date(SUNDAY_UTC + dow * DAY),
  )
}

/** 'HH:MM[:SS]' wall-clock time → "19:45" in the locale's digits. */
export function formatClock(startTime: string, locale: string): string {
  const [h = '0', m = '0'] = startTime.split(':')
  return new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(2023, 0, 1, Number(h), Number(m))))
}

export interface ScheduleLike {
  recurrence: 'weekly' | 'once'
  days_of_week: number[]
  start_time: string
  starts_on?: string | null
}

/**
 * The days and time of a lesson, in the mosque's own wall-clock time:
 * weekly → { kind: 'weekly', days: "Tuesday" | "Sun, Tue and Thu", time }
 * once   → { kind: 'once', days: "Sat, Dec 19", time }
 */
export function scheduleParts(
  series: ScheduleLike,
  locale: string,
): { kind: 'weekly' | 'once'; days: string; time: string } {
  const time = formatClock(series.start_time, locale)
  if (series.recurrence === 'once') {
    const date = series.starts_on ? new Date(`${series.starts_on}T12:00:00Z`) : null
    const days =
      date && !Number.isNaN(date.getTime())
        ? new Intl.DateTimeFormat(locale, {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            timeZone: 'UTC',
          }).format(date)
        : ''
    return { kind: 'once', days, time }
  }
  const sorted = [...new Set(series.days_of_week)].filter((d) => d >= 0 && d <= 6).sort((a, b) => a - b)
  const style = sorted.length > 1 ? 'short' : 'long'
  const names = sorted.map((d) => weekdayName(d, locale, style))
  const days = new Intl.ListFormat(locale, { style: 'short', type: 'conjunction' }).format(names)
  return { kind: 'weekly', days, time }
}

/**
 * An occurrence instant as the mosque sees it: { weekday: "Tue", time: "19:45",
 * relative: "in 2 days" | "today" | "tomorrow" }. Relative days count calendar days in
 * the mosque's time zone.
 */
export function occurrenceParts(
  date: Date,
  timeZone: string,
  now: Date,
  locale: string,
): { weekday: string; time: string; relative: string } {
  const tz = safeTimeZone(timeZone)
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: tz }).format(date)
  const time = new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: tz,
  }).format(date)
  const a = new TZDate(date.getTime(), tz)
  const b = new TZDate(now.getTime(), tz)
  const dayA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())
  const dayB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())
  const days = Math.round((dayA - dayB) / DAY)
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(days, 'day')
  return { weekday, time, relative }
}
