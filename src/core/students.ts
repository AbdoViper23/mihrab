import type { DB } from './client'
import type { Database } from './database.types'
import { isUuid } from './mosques'

export type StudentRow = Database['public']['Tables']['students']['Row']

export interface StudentWithGuardianInfo extends StudentRow {
  guardianCount: number
}

export async function listStudents(
  db: DB,
  circleId: string,
): Promise<StudentWithGuardianInfo[]> {
  if (!isUuid(circleId)) return []

  const { data: students, error } = await db
    .from('students')
    .select('*')
    .eq('circle_id', circleId)
    .order('display_name', { ascending: true })

  if (error) {
    throw new Error(`Failed to list students: ${error.message}`)
  }

  if (!students || students.length === 0) {
    return []
  }

  const studentIds = students.map((s) => s.id)
  const { data: guardians } = await db
    .from('student_guardians')
    .select('student_id')
    .in('student_id', studentIds)

  const counts = new Map<string, number>()
  for (const g of guardians ?? []) {
    counts.set(g.student_id, (counts.get(g.student_id) ?? 0) + 1)
  }

  return students.map((s) => ({
    ...s,
    guardianCount: counts.get(s.id) ?? 0,
  }))
}

export async function getStudent(
  db: DB,
  circleId: string,
  studentId: string,
): Promise<StudentRow | null> {
  if (!isUuid(circleId) || !isUuid(studentId)) return null

  const { data, error } = await db
    .from('students')
    .select('*')
    .eq('id', studentId)
    .eq('circle_id', circleId)
    .maybeSingle()

  if (error) {
    throw new Error(`Failed to fetch student: ${error.message}`)
  }

  return data
}

export async function addStudent(
  db: DB,
  circleId: string,
  displayName: string,
): Promise<StudentRow> {
  const { data, error } = await db
    .from('students')
    .insert({
      circle_id: circleId,
      display_name: displayName.trim(),
    })
    .select('*')
    .single()

  if (error) {
    throw new Error(`Failed to add student: ${error.message}`)
  }

  return data
}

export async function renameStudent(
  db: DB,
  studentId: string,
  displayName: string,
): Promise<StudentRow> {
  const { data, error } = await db
    .from('students')
    .update({ display_name: displayName.trim() })
    .eq('id', studentId)
    .select('*')
    .single()

  if (error) {
    throw new Error(`Failed to rename student: ${error.message}`)
  }

  return data
}

export async function removeStudent(db: DB, studentId: string): Promise<void> {
  const { error } = await db.from('students').delete().eq('id', studentId)
  if (error) {
    throw new Error(`Failed to remove student: ${error.message}`)
  }
}

export async function getGuardianStudentInCircle(
  db: DB,
  circleId: string,
  userId: string,
): Promise<string | null> {
  if (!isUuid(circleId)) return null

  const { data: links, error: linkErr } = await db
    .from('student_guardians')
    .select('student_id')
    .eq('user_id', userId)

  if (linkErr || !links || links.length === 0) return null

  const { data: students } = await db
    .from('students')
    .select('id')
    .eq('circle_id', circleId)
    .in(
      'id',
      links.map((l) => l.student_id),
    )
    .order('created_at', { ascending: false })
    .limit(1)

  return students?.[0]?.id ?? null
}
