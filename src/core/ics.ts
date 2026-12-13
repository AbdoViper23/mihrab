import { TZDate } from '@date-fns/tz'
import { safeTimeZone } from './schedule'

/**
 * iCalendar (.ics, RFC 5545) files for "Add to calendar". Pure: no I/O, `now` is passed in.
 *
 * A weekly lesson series becomes one VEVENT with an RRULE in the mosque's time zone (TZID),
 * so calendars keep the local time across daylight-saving changes. A one-off lesson or an
 * event becomes a single VEVENT. Calendar apps resolve IANA TZIDs themselves, so no
 * VTIMEZONE block is emitted.
 */

export interface SeriesIcsInput {
  uid: string
  title: string
  description?: string
  location?: string
  timezone: string
  recurrence: 'weekly' | 'once'
  days_of_week: number[] // 0 = Sunday … 6 = Saturday
  start_time: string // 'HH:MM' or 'HH:MM:SS', local to `timezone`
  duration_minutes: number
  starts_on?: string | null // 'YYYY-MM-DD'
  ends_on?: string | null // 'YYYY-MM-DD'
  now: Date
}

export interface EventIcsInput {
  uid: string
  title: string
  description?: string
  location?: string
  startsAt: string // ISO instant
  endsAt?: string | null // ISO instant
  now: Date
}

const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const
const CRLF = '\r\n'

const pad = (n: number, width = 2) => String(n).padStart(width, '0')

/** Escapes TEXT values: backslash, semicolon, comma and newlines. */
function escapeText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n')
}

/** Folds a content line to at most 75 octets per physical line, never splitting a character. */
function foldLine(line: string): string {
  const encoder = new TextEncoder()
  const out: string[] = []
  let current = ''
  let bytes = 0
  let limit = 75
  for (const char of line) {
    const size = encoder.encode(char).length
    if (bytes + size > limit) {
      out.push(current)
      current = ' '
      bytes = 1
      limit = 75
    }
    current += char
    bytes += size
  }
  out.push(current)
  return out.join(CRLF)
}

function utcStamp(date: Date): string {
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  )
}

function parseTime(value: string): { h: number; m: number; s: number } {
  const [h, m, s] = value.split(':').map((part) => Number.parseInt(part, 10))
  return {
    h: Number.isFinite(h) ? h : 0,
    m: Number.isFinite(m) ? m : 0,
    s: Number.isFinite(s) ? s : 0,
  }
}

function parseYmd(value: string): { y: number; mo: number; d: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (!match) return null
  return { y: Number(match[1]), mo: Number(match[2]), d: Number(match[3]) }
}

function textLines(input: { title: string; description?: string; location?: string }): string[] {
  const out = [`SUMMARY:${escapeText(input.title)}`]
  if (input.description?.trim()) out.push(`DESCRIPTION:${escapeText(input.description.trim())}`)
  if (input.location?.trim()) out.push(`LOCATION:${escapeText(input.location.trim())}`)
  return out
}

function calendar(eventLines: string[]): string {
  const all = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mihrab//Mihrab//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    ...eventLines,
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return all.map(foldLine).join(CRLF) + CRLF
}

export function buildSeriesIcs(s: SeriesIcsInput): string {
  const tz = safeTimeZone(s.timezone)
  const { h, m, s: sec } = parseTime(s.start_time)

  // Start from today in the mosque's time zone, or starts_on if that is later.
  const today = new TZDate(s.now.getTime(), tz)
  let cursor = new TZDate(today.getFullYear(), today.getMonth(), today.getDate(), h, m, sec, tz)
  const startsOn = s.starts_on ? parseYmd(s.starts_on) : null
  if (startsOn) {
    const fromStart = new TZDate(startsOn.y, startsOn.mo - 1, startsOn.d, h, m, sec, tz)
    if (s.recurrence === 'once' || fromStart.getTime() > cursor.getTime()) cursor = fromStart
  }

  const days = [...new Set(s.days_of_week.filter((d) => d >= 0 && d <= 6))].sort((a, b) => a - b)
  const weekly = s.recurrence === 'weekly' && days.length > 0

  if (weekly) {
    // First listed weekday on or after the cursor whose start hasn't passed yet.
    for (let i = 0; i < 14; i++) {
      const candidate = new TZDate(
        cursor.getFullYear(),
        cursor.getMonth(),
        cursor.getDate() + i,
        h,
        m,
        sec,
        tz,
      )
      if (days.includes(candidate.getDay()) && candidate.getTime() >= s.now.getTime()) {
        cursor = candidate
        break
      }
    }
  }

  const local =
    `${cursor.getFullYear()}${pad(cursor.getMonth() + 1)}${pad(cursor.getDate())}` +
    `T${pad(h)}${pad(m)}${pad(sec)}`

  const lines = [
    `UID:${s.uid}`,
    `DTSTAMP:${utcStamp(s.now)}`,
    `DTSTART;TZID=${tz}:${local}`,
    `DURATION:PT${Math.max(1, Math.round(s.duration_minutes))}M`,
  ]

  if (weekly) {
    let rule = `RRULE:FREQ=WEEKLY;BYDAY=${days.map((d) => BYDAY[d]).join(',')}`
    const endsOn = s.ends_on ? parseYmd(s.ends_on) : null
    if (endsOn) {
      // UNTIL must be UTC when DTSTART carries a TZID: the end of ends_on in the mosque's zone.
      const until = new TZDate(endsOn.y, endsOn.mo - 1, endsOn.d, 23, 59, 59, tz)
      rule += `;UNTIL=${utcStamp(new Date(until.getTime()))}`
    }
    lines.push(rule)
  }

  lines.push(...textLines(s))
  return calendar(lines)
}

export function buildEventIcs(e: EventIcsInput): string {
  const start = new Date(e.startsAt)
  const end = e.endsAt ? new Date(e.endsAt) : null
  const lines = [`UID:${e.uid}`, `DTSTAMP:${utcStamp(e.now)}`, `DTSTART:${utcStamp(start)}`]
  if (end && !Number.isNaN(end.getTime()) && end.getTime() > start.getTime()) {
    lines.push(`DTEND:${utcStamp(end)}`)
  } else {
    lines.push('DURATION:PT1H')
  }
  lines.push(...textLines(e))
  return calendar(lines)
}
