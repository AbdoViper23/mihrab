import { describe, expect, it } from 'vitest'
import { buildEventIcs, buildSeriesIcs } from './ics'

// Monday 2026-12-14 09:00 UTC (11:00 in Cairo).
const now = new Date('2026-12-14T09:00:00Z')

function lines(ics: string): string[] {
  return ics.split('\r\n')
}

describe('buildSeriesIcs', () => {
  const weekly = {
    uid: 'series-1@mihrab',
    title: 'Tafsir of Surah Yusuf',
    timezone: 'Africa/Cairo',
    recurrence: 'weekly' as const,
    days_of_week: [4],
    start_time: '19:30:00',
    duration_minutes: 90,
    now,
  }

  it('builds a weekly VEVENT in the mosque time zone', () => {
    const ics = buildSeriesIcs(weekly)
    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('BEGIN:VEVENT')
    expect(ics).toContain('END:VEVENT')
    const dtstart = lines(ics).find((l) => l.startsWith('DTSTART'))!
    expect(dtstart).toMatch(/^DTSTART;TZID=Africa\/Cairo:\d{8}T193000$/)
    const ymd = dtstart.split(':')[1].slice(0, 8)
    const date = new Date(`${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}T12:00:00Z`)
    expect(date.getUTCDay()).toBe(4) // Thursday
    expect(ymd).toBe('20261217') // first Thursday on or after "now"
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=TH')
    expect(ics).toContain('DURATION:PT90M')
    expect(ics).toContain('UID:series-1@mihrab')
    expect(ics).toContain('DTSTAMP:20261214T090000Z')
  })

  it('uses CRLF line endings throughout', () => {
    const ics = buildSeriesIcs(weekly)
    expect(ics.endsWith('\r\n')).toBe(true)
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/)
  })

  it('accepts HH:MM start times and starts no earlier than starts_on', () => {
    const ics = buildSeriesIcs({ ...weekly, start_time: '06:05', starts_on: '2027-01-01' })
    // 2027-01-01 is a Friday; the first Thursday on or after it is 2027-01-07.
    expect(ics).toContain('DTSTART;TZID=Africa/Cairo:20270107T060500')
  })

  it('lists several days and ends with a UTC UNTIL', () => {
    const ics = buildSeriesIcs({ ...weekly, days_of_week: [1, 4], ends_on: '2027-03-31' })
    // Monday 14 Dec 2026 19:30 Cairo is still ahead of "now".
    expect(ics).toContain('DTSTART;TZID=Africa/Cairo:20261214T193000')
    expect(ics).toMatch(/RRULE:FREQ=WEEKLY;BYDAY=MO,TH;UNTIL=20270331T\d{6}Z/)
  })

  it('emits a single event without RRULE for one-off lessons', () => {
    const ics = buildSeriesIcs({
      ...weekly,
      recurrence: 'once',
      days_of_week: [],
      starts_on: '2026-12-20',
    })
    expect(ics).toContain('DTSTART;TZID=Africa/Cairo:20261220T193000')
    expect(ics).not.toContain('RRULE')
  })

  it('escapes commas, semicolons, backslashes and newlines in text', () => {
    const ics = buildSeriesIcs({
      ...weekly,
      title: 'Fiqh, part 1; basics',
      description: 'Line one\nLine two \\ end',
      location: 'Masjid Al-Noor, Cairo',
    })
    expect(ics).toContain('SUMMARY:Fiqh\\, part 1\\; basics')
    expect(ics).toContain('DESCRIPTION:Line one\\nLine two \\\\ end')
    expect(ics).toContain('LOCATION:Masjid Al-Noor\\, Cairo')
  })

  it('folds long lines at 75 octets without splitting characters', () => {
    const title = 'تفسير سورة يوسف '.repeat(10)
    const ics = buildSeriesIcs({ ...weekly, title })
    const encoder = new TextEncoder()
    for (const line of lines(ics)) {
      expect(encoder.encode(line).length).toBeLessThanOrEqual(75)
    }
    const unfolded = ics.replace(/\r\n /g, '')
    expect(unfolded).toContain(`SUMMARY:${title}`)
  })
})

describe('buildEventIcs', () => {
  it('builds a single UTC event', () => {
    const ics = buildEventIcs({
      uid: 'post-9@mihrab',
      title: 'Community Fajr & Breakfast',
      startsAt: '2026-12-19T03:30:00Z',
      endsAt: '2026-12-19T05:00:00.000Z',
      now,
    })
    expect(ics).toContain('BEGIN:VEVENT')
    expect(ics).toContain('DTSTART:20261219T033000Z')
    expect(ics).toContain('DTEND:20261219T050000Z')
    expect(ics).not.toContain('RRULE')
  })

  it('falls back to a one-hour duration when there is no end', () => {
    const ics = buildEventIcs({
      uid: 'post-9@mihrab',
      title: 'Iftar',
      description: 'Bring dates, water; and friends',
      startsAt: '2026-12-19T03:30:00Z',
      now,
    })
    expect(ics).toContain('DURATION:PT1H')
    expect(ics).toContain('DESCRIPTION:Bring dates\\, water\\; and friends')
  })
})
