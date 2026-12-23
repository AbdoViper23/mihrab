import type { DB } from './client'
import type { Database } from './database.types'
import { isUuid } from './mosques'
import { getSurah } from './quran/surahs'
import type {
  AttendanceItemValues,
  AttendanceStatus,
  ProgressEntryValues,
  ProgressKind,
} from './schemas/progress'

export type CircleSessionRow = Database['public']['Tables']['circle_sessions']['Row']
export type AttendanceRow = Database['public']['Tables']['attendance']['Row']
export type ProgressEntryRow = Database['public']['Tables']['progress_entries']['Row']
export type StudentMessageRow = Database['public']['Tables']['student_messages']['Row']

export interface StudentMessageWithAuthor extends StudentMessageRow {
  author_name: string
}

export interface AttendanceSummary {
  present: number
  late: number
  absent: number
  excused: number
  total: number
}

export interface TimelineDay {
  date: string // YYYY-MM-DD
  sessionTitle: string | null
  attendance: AttendanceStatus | null
  attendanceNote: string | null
  progress: ProgressEntryRow[]
}

export interface StudentTimeline {
  attendanceSummary: AttendanceSummary
  days: TimelineDay[]
}

export interface TodaySessionState {
  session: CircleSessionRow | null
  attendanceByStudent: Record<string, AttendanceStatus>
  progressCountByStudent: Record<string, number>
}

export function formatSurahRange(
  range: {
    surah_from: number
    ayah_from: number
    surah_to: number
    ayah_to: number
  },
  locale = 'en',
): string {
  const from = getSurah(range.surah_from)
  const to = getSurah(range.surah_to)
  const isArabic = locale.startsWith('ar')

  const fromName = from
    ? isArabic
      ? from.nameArabic
      : from.nameEnglish
    : `#${range.surah_from}`
  const toName = to
    ? isArabic
      ? to.nameArabic
      : to.nameEnglish
    : `#${range.surah_to}`

  if (range.surah_from === range.surah_to) {
    if (range.ayah_from === range.ayah_to) {
      return `${fromName} ${range.ayah_from}`
    }
    return `${fromName} ${range.ayah_from}–${range.ayah_to}`
  }

  return `${fromName} ${range.ayah_from} – ${toName} ${range.ayah_to}`
}

export function formatStars(rating: number | null | undefined): string {
  if (!rating || rating < 1) return ''
  const clamped = Math.max(1, Math.min(5, Math.round(rating)))
  return '★'.repeat(clamped) + '☆'.repeat(5 - clamped)
}

export async function createSession(
  db: DB,
  circleId: string,
  opts: { sessionDate?: string; title?: string | null; notes?: string | null } = {},
): Promise<CircleSessionRow> {
  const { data, error } = await db
    .from('circle_sessions')
    .insert({
      circle_id: circleId,
      session_date: opts.sessionDate ?? new Date().toISOString().slice(0, 10),
      title: opts.title ?? null,
      notes: opts.notes ?? null,
    })
    .select('*')
    .single()

  if (error) {
    throw new Error(`Failed to create circle session: ${error.message}`)
  }

  return data
}

export async function getOrCreateTodaySession(
  db: DB,
  circleId: string,
  sessionDate: string,
  title?: string | null,
): Promise<CircleSessionRow> {
  const { data: existing, error: findErr } = await db
    .from('circle_sessions')
    .select('*')
    .eq('circle_id', circleId)
    .eq('session_date', sessionDate)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (findErr) {
    throw new Error(`Failed to lookup today's session: ${findErr.message}`)
  }

  if (existing) {
    return existing
  }

  return createSession(db, circleId, { sessionDate, title })
}

export async function getTodaySessionState(
  db: DB,
  circleId: string,
  sessionDate: string,
): Promise<TodaySessionState> {
  if (!isUuid(circleId)) {
    return { session: null, attendanceByStudent: {}, progressCountByStudent: {} }
  }

  const { data: session } = await db
    .from('circle_sessions')
    .select('*')
    .eq('circle_id', circleId)
    .eq('session_date', sessionDate)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (!session) {
    return { session: null, attendanceByStudent: {}, progressCountByStudent: {} }
  }

  const [{ data: attRows }, { data: progRows }] = await Promise.all([
    db.from('attendance').select('student_id, status').eq('session_id', session.id),
    db.from('progress_entries').select('student_id').eq('session_id', session.id),
  ])

  const attendanceByStudent: Record<string, AttendanceStatus> = {}
  for (const row of attRows ?? []) {
    attendanceByStudent[row.student_id] = row.status
  }

  const progressCountByStudent: Record<string, number> = {}
  for (const row of progRows ?? []) {
    progressCountByStudent[row.student_id] = (progressCountByStudent[row.student_id] ?? 0) + 1
  }

  return { session, attendanceByStudent, progressCountByStudent }
}

export async function saveAttendance(
  db: DB,
  sessionId: string,
  rows: AttendanceItemValues[],
): Promise<void> {
  if (rows.length === 0) return

  const payload = rows.map((r) => ({
    session_id: sessionId,
    student_id: r.student_id,
    status: r.status,
    note: r.note ?? null,
  }))

  const { error } = await db
    .from('attendance')
    .upsert(payload, { onConflict: 'session_id,student_id' })

  if (error) {
    throw new Error(`Failed to save attendance: ${error.message}`)
  }
}

export async function addProgress(
  db: DB,
  entry: ProgressEntryValues,
): Promise<ProgressEntryRow> {
  const { data, error } = await db
    .from('progress_entries')
    .insert({
      student_id: entry.student_id,
      session_id: entry.session_id ?? null,
      kind: entry.kind,
      surah_from: entry.surah_from,
      ayah_from: entry.ayah_from,
      surah_to: entry.surah_to,
      ayah_to: entry.ayah_to,
      tajweed_rating: entry.tajweed_rating ?? null,
      fluency_rating: entry.fluency_rating ?? null,
      grade: entry.grade ?? null,
      note: entry.note ?? null,
    })
    .select('*')
    .single()

  if (error) {
    throw new Error(`Failed to save progress entry: ${error.message}`)
  }

  return data
}

export async function getStudentTimeline(
  db: DB,
  studentId: string,
): Promise<StudentTimeline> {
  if (!isUuid(studentId)) {
    return {
      attendanceSummary: { present: 0, late: 0, absent: 0, excused: 0, total: 0 },
      days: [],
    }
  }

  const [{ data: progressRows, error: progErr }, { data: attendanceRows, error: attErr }] =
    await Promise.all([
      db
        .from('progress_entries')
        .select('*')
        .eq('student_id', studentId)
        .order('created_at', { ascending: false }),
      db.from('attendance').select('*').eq('student_id', studentId),
    ])

  if (progErr) {
    throw new Error(`Failed to load student progress: ${progErr.message}`)
  }
  if (attErr) {
    throw new Error(`Failed to load student attendance: ${attErr.message}`)
  }

  // Collect all referenced session IDs to resolve dates & titles
  const sessionIds = Array.from(
    new Set(
      [
        ...(attendanceRows ?? []).map((a) => a.session_id),
        ...(progressRows ?? []).map((p) => p.session_id),
      ].filter((id): id is string => Boolean(id)),
    ),
  )

  let sessionsById = new Map<string, { session_date: string; title: string | null }>()
  if (sessionIds.length > 0) {
    const { data: sessions } = await db
      .from('circle_sessions')
      .select('id, session_date, title')
      .in('id', sessionIds)
    sessionsById = new Map(
      (sessions ?? []).map((s) => [s.id, { session_date: s.session_date, title: s.title }]),
    )
  }

  const summary: AttendanceSummary = {
    present: 0,
    late: 0,
    absent: 0,
    excused: 0,
    total: 0,
  }

  const dayMap = new Map<string, TimelineDay>()
  const ensureDay = (date: string, sessionTitle: string | null = null): TimelineDay => {
    let day = dayMap.get(date)
    if (!day) {
      day = {
        date,
        sessionTitle,
        attendance: null,
        attendanceNote: null,
        progress: [],
      }
      dayMap.set(date, day)
    } else if (!day.sessionTitle && sessionTitle) {
      day.sessionTitle = sessionTitle
    }
    return day
  }

  for (const att of attendanceRows ?? []) {
    summary.total++
    summary[att.status]++
    const sess = sessionsById.get(att.session_id)
    const date = sess?.session_date ?? new Date().toISOString().slice(0, 10)
    const day = ensureDay(date, sess?.title ?? null)
    day.attendance = att.status
    day.attendanceNote = att.note
  }

  for (const prog of progressRows ?? []) {
    const sess = prog.session_id ? sessionsById.get(prog.session_id) : undefined
    const date = sess?.session_date ?? prog.created_at.slice(0, 10)
    const day = ensureDay(date, sess?.title ?? null)
    day.progress.push(prog)
  }

  const days = Array.from(dayMap.values()).sort((a, b) => b.date.localeCompare(a.date))

  return { attendanceSummary: summary, days }
}

export async function listMessages(
  db: DB,
  studentId: string,
): Promise<StudentMessageWithAuthor[]> {
  if (!isUuid(studentId)) return []

  const { data: messages, error } = await db
    .from('student_messages')
    .select('*')
    .eq('student_id', studentId)
    .order('created_at', { ascending: true })

  if (error) {
    throw new Error(`Failed to load student messages: ${error.message}`)
  }

  if (!messages || messages.length === 0) return []

  const authorIds = Array.from(new Set(messages.map((m) => m.author_id)))
  const { data: profiles } = await db
    .from('profiles')
    .select('id, display_name')
    .in('id', authorIds)

  const namesById = new Map((profiles ?? []).map((p) => [p.id, p.display_name]))

  return messages.map((m) => ({
    ...m,
    author_name: namesById.get(m.author_id) || 'Member',
  }))
}

export async function sendMessage(
  db: DB,
  studentId: string,
  body: string,
  opts: { id?: string } = {},
): Promise<StudentMessageRow> {
  const { data, error } = await db
    .from('student_messages')
    .insert({
      student_id: studentId,
      body: body.trim(),
      // Client-picked id: the optimistic bubble and the stored message are the same one.
      ...(opts.id ? { id: opts.id } : {}),
    })
    .select('*')
    .single()

  // A retry of a message that already went through: return the stored one.
  if (error?.code === '23505' && opts.id) {
    const existing = await db.from('student_messages').select('*').eq('id', opts.id).maybeSingle()
    if (existing.data) return existing.data
  }

  if (error) {
    throw new Error(`Failed to send message: ${error.message}`)
  }

  return data
}

/**
 * Mark a student's notifications read: `progress` when the progress page opens, `messages`
 * when the private chat opens (both links: the student page, and its /chat screen).
 */
export async function markStudentNotificationsRead(
  db: DB,
  circleId: string,
  studentId: string,
  scope: 'all' | 'progress' | 'messages' = 'all',
): Promise<void> {
  if (!isUuid(circleId) || !isUuid(studentId)) return

  const link = `/circles/${circleId}/students/${studentId}`
  let query = db
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .in('link', [link, `${link}/chat`])
    .is('read_at', null)
  if (scope === 'progress') query = query.neq('type', 'message.new')
  if (scope === 'messages') query = query.eq('type', 'message.new')
  await query
}

export type { ProgressKind }
