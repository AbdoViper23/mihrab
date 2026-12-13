import { nextOccurrences, safeTimeZone, type ScheduleSeries } from '@/core/schedule'

export const PROFILE_TABS = ['posts', 'lessons', 'recordings', 'circles'] as const
export type ProfileTab = (typeof PROFILE_TABS)[number]

export function isProfileTab(value: unknown): value is ProfileTab {
  return typeof value === 'string' && (PROFILE_TABS as readonly string[]).includes(value)
}

/** Google Maps directions from the viewer's location to the mosque. */
export function directionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`
}

export interface TimetableSeries extends ScheduleSeries {
  id: string
  title: string
  teacher_name: string | null
}

export interface TimetableRow {
  key: string
  seriesId: string
  title: string
  teacher: string | null
  /** Short weekday in the mosque's time zone, e.g. "Thu" / "الخميس". */
  day: string
  /** Start time in the mosque's time zone, e.g. "19:30" / "٧:٣٠ م". */
  time: string
  date: Date
}

/** Weekday + time labels for an instant, in the mosque's time zone and the viewer's locale. */
export function slotLabels(date: Date, timeZone: string, locale: string): { day: string; time: string } {
  const tz = safeTimeZone(timeZone)
  const day = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: tz }).format(date)
  const time = new Intl.DateTimeFormat(locale, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: tz,
    // English reads best as 24h (as on mosque boards); Arabic keeps its ص/م default.
    ...(locale.startsWith('ar') ? {} : { hourCycle: 'h23' as const }),
  }).format(date)
  return { day, time }
}

/**
 * Every lesson in the next 7 days (from `now`), soonest first — the "This week" timetable.
 * Times are the mosque's local times (lesson schedules are local to the mosque).
 */
export function weekTimetable(
  series: TimetableSeries[],
  timeZone: string,
  locale: string,
  now: Date,
): TimetableRow[] {
  const tz = safeTimeZone(timeZone)
  const weekEnd = now.getTime() + 7 * 24 * 60 * 60 * 1000
  return series
    .flatMap((s) =>
      nextOccurrences(s, tz, { from: now, count: 7 })
        .filter((d) => d.getTime() <= weekEnd)
        .map((date) => ({ s, date })),
    )
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .map(({ s, date }) => ({
      key: `${s.id}:${date.toISOString()}`,
      seriesId: s.id,
      title: s.title,
      teacher: s.teacher_name,
      date,
      ...slotLabels(date, tz, locale),
    }))
}

/** "2h", "3d", "Dec 4" — compact post age, like a social feed. */
export function timeAgo(iso: string, now: Date, locale: string): string {
  const then = new Date(iso)
  const seconds = Math.round((now.getTime() - then.getTime()) / 1000)
  if (Number.isNaN(seconds)) return ''
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'always', style: 'narrow' })
  if (seconds < 60) return rtf.format(0, 'second')
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return rtf.format(-minutes, 'minute')
  const hours = Math.round(minutes / 60)
  if (hours < 24) return rtf.format(-hours, 'hour')
  const days = Math.round(hours / 24)
  if (days < 7) return rtf.format(-days, 'day')
  return new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    ...(then.getFullYear() !== now.getFullYear() ? { year: 'numeric' as const } : {}),
  }).format(then)
}
