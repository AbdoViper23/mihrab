import type { DB } from './client'
import type { Database, Json } from './database.types'
import { isUuid } from './mosques'
import type { CreateCircleValues, CreateInviteValues, UpdateCircleValues } from './schemas/circles'

export type CircleRow = Database['public']['Tables']['circles']['Row']
export type CircleMemberRow = Database['public']['Tables']['circle_members']['Row']
export type CircleInviteRow = Database['public']['Tables']['circle_invites']['Row']
export type CircleType = Database['public']['Enums']['circle_type']
export type CircleRole = Database['public']['Enums']['circle_role']
export type InvitePreviewRow =
  Database['public']['Functions']['invite_preview']['Returns'][number]

export interface LearningCircleSettings {
  attendance: boolean
  progress: boolean
  grades: boolean
  parent_notes: boolean
}

export interface MyCircleItem {
  circle: CircleRow
  role: CircleRole
  mosqueName: string | null
  mosqueSlug: string | null
}

export interface ChildLastProgress {
  kind: Database['public']['Enums']['progress_kind']
  surah_from: number
  ayah_from: number
  surah_to: number
  ayah_to: number
  tajweed_rating: number | null
  created_at: string
}

export interface MyChildCircleItem {
  studentId: string
  studentName: string
  circleId: string
  circleName: string
  mosqueName: string | null
  lastProgress: ChildLastProgress | null
  unreadMessages: number
  /** The circle lets parents message the teachers (settings.parent_notes). */
  parentChat: boolean
}

export interface MyCirclesResult {
  teaching: MyCircleItem[]
  children: MyChildCircleItem[]
  member: MyCircleItem[]
}

export interface CircleTeacher {
  user_id: string
  role: CircleRole
  display_name: string
}

export interface CircleDetail {
  circle: CircleRow
  myRole: CircleRole | null
  isStaff: boolean
  mosque: { id: string; name: string; slug: string } | null
  teachers: CircleTeacher[]
  /**
   * Members the caller may see (RLS): everyone for staff and in friends circles;
   * only the teachers and yourself for parents/students in a learning circle.
   */
  members: CircleTeacher[]
  myChildren: Array<{ id: string; display_name: string }>
}

export interface CircleInviteWithStudent extends CircleInviteRow {
  student_name: string | null
}

/** A friends circle's settings: `{ chat, heatmap, heatmap_goal }` (create_circle default `chat: true`). */
export function readFriendsChat(raw: Json): boolean {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return (raw as Record<string, unknown>).chat !== false
  }
  return true
}

export function parseLearningSettings(raw: Json): LearningCircleSettings {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const obj = raw as Record<string, unknown>
    return {
      attendance: obj.attendance !== false,
      progress: obj.progress !== false,
      grades: obj.grades === true,
      parent_notes: obj.parent_notes !== false,
    }
  }
  return {
    attendance: true,
    progress: true,
    grades: false,
    parent_notes: true,
  }
}

export async function getMyCircles(db: DB, userId: string): Promise<MyCirclesResult> {
  // Memberships and guardian links don't depend on each other: one round trip, not two.
  const [membershipsRes, guardianRes] = await Promise.all([
    db
      .from('circle_members')
      .select('circle_id, role, joined_at')
      .eq('user_id', userId)
      .order('joined_at', { ascending: false }),
    db.from('student_guardians').select('student_id').eq('user_id', userId),
  ])
  const { data: memberships, error: memError } = membershipsRes

  if (memError) {
    throw new Error(`Failed to fetch circle memberships: ${memError.message}`)
  }

  const circleIds = (memberships ?? []).map((m) => m.circle_id)
  let circlesById = new Map<string, CircleRow>()
  let mosquesById = new Map<string, { name: string; slug: string }>()

  if (circleIds.length > 0) {
    const { data: circles, error: circlesError } = await db
      .from('circles')
      .select('*')
      .in('id', circleIds)

    if (circlesError) {
      throw new Error(`Failed to fetch circles: ${circlesError.message}`)
    }

    circlesById = new Map((circles ?? []).map((c) => [c.id, c]))

    const mosqueIds = Array.from(
      new Set((circles ?? []).map((c) => c.mosque_id).filter((id): id is string => Boolean(id))),
    )
    if (mosqueIds.length > 0) {
      const { data: mosques } = await db
        .from('mosques')
        .select('id, name, slug')
        .in('id', mosqueIds)
      mosquesById = new Map((mosques ?? []).map((m) => [m.id, { name: m.name, slug: m.slug }]))
    }
  }

  // Guardian-linked children (fetched above, alongside the memberships)
  const { data: guardianLinks, error: guardianErr } = guardianRes

  if (guardianErr) {
    throw new Error(`Failed to fetch guardian links: ${guardianErr.message}`)
  }

  const children: MyChildCircleItem[] = []
  const guardianCircleIds = new Set<string>()
  const guardianStudentIds = (guardianLinks ?? []).map((g) => g.student_id)

  if (guardianStudentIds.length > 0) {
    const [{ data: studentRows, error: studentErr }, { data: progressRows }, { data: unreadNotifs }] =
      await Promise.all([
        db
          .from('students')
          .select('id, display_name, circle_id')
          .in('id', guardianStudentIds)
          .order('display_name', { ascending: true }),
        db
          .from('progress_entries')
          .select('student_id, kind, surah_from, ayah_from, surah_to, ayah_to, tajweed_rating, created_at')
          .in('student_id', guardianStudentIds)
          .order('created_at', { ascending: false }),
        db
          .from('notifications')
          .select('data')
          .eq('type', 'message.new')
          .is('read_at', null),
      ])

    if (studentErr) {
      throw new Error(`Failed to fetch guardian students: ${studentErr.message}`)
    }

    const latestProgressByStudent = new Map<string, ChildLastProgress>()
    for (const p of progressRows ?? []) {
      if (!latestProgressByStudent.has(p.student_id)) {
        latestProgressByStudent.set(p.student_id, {
          kind: p.kind,
          surah_from: p.surah_from,
          ayah_from: p.ayah_from,
          surah_to: p.surah_to,
          ayah_to: p.ayah_to,
          tajweed_rating: p.tajweed_rating,
          created_at: p.created_at,
        })
      }
    }

    const unreadByStudent = new Map<string, number>()
    for (const n of unreadNotifs ?? []) {
      if (n.data && typeof n.data === 'object' && !Array.isArray(n.data)) {
        const sid = (n.data as Record<string, unknown>).student_id
        if (typeof sid === 'string') {
          unreadByStudent.set(sid, (unreadByStudent.get(sid) ?? 0) + 1)
        }
      }
    }

    for (const s of studentRows ?? []) {
      const circle = circlesById.get(s.circle_id)
      if (!circle) continue
      guardianCircleIds.add(circle.id)
      const mosque = circle.mosque_id ? mosquesById.get(circle.mosque_id) : undefined
      children.push({
        studentId: s.id,
        studentName: s.display_name,
        circleId: circle.id,
        circleName: circle.name,
        mosqueName: mosque?.name ?? null,
        lastProgress: latestProgressByStudent.get(s.id) ?? null,
        unreadMessages: unreadByStudent.get(s.id) ?? 0,
        parentChat: parseLearningSettings(circle.settings).parent_notes,
      })
    }
  }

  const teaching: MyCircleItem[] = []
  const member: MyCircleItem[] = []

  for (const m of memberships ?? []) {
    const circle = circlesById.get(m.circle_id)
    if (!circle) continue
    const mosque = circle.mosque_id ? mosquesById.get(circle.mosque_id) : undefined
    const item: MyCircleItem = {
      circle,
      role: m.role,
      mosqueName: mosque?.name ?? null,
      mosqueSlug: mosque?.slug ?? null,
    }

    if (m.role === 'owner' || m.role === 'teacher') {
      teaching.push(item)
    } else if (m.role === 'parent' && guardianCircleIds.has(circle.id)) {
      // Already represented under My children
      continue
    } else {
      member.push(item)
    }
  }

  return { teaching, children, member }
}

export async function getCircle(
  db: DB,
  circleId: string,
  userId: string,
): Promise<CircleDetail | null> {
  if (!isUuid(circleId)) return null

  const { data: circle, error: circleErr } = await db
    .from('circles')
    .select('*')
    .eq('id', circleId)
    .maybeSingle()

  if (circleErr) {
    throw new Error(`Failed to fetch circle "${circleId}": ${circleErr.message}`)
  }
  if (!circle) return null

  const { data: members, error: membersErr } = await db
    .from('circle_members')
    .select('user_id, role')
    .eq('circle_id', circleId)

  if (membersErr) {
    throw new Error(`Failed to fetch circle members: ${membersErr.message}`)
  }

  const myRow = (members ?? []).find((m) => m.user_id === userId) ?? null
  const myRole = myRow?.role ?? null
  const isStaff = myRole === 'owner' || myRole === 'teacher'

  // Resolve member profiles (only the rows RLS lets the caller see)
  const visibleMembers = members ?? []
  let profilesById = new Map<string, string>()
  if (visibleMembers.length > 0) {
    const { data: profiles } = await db
      .from('profiles')
      .select('id, display_name')
      .in(
        'id',
        visibleMembers.map((m) => m.user_id),
      )
    profilesById = new Map((profiles ?? []).map((p) => [p.id, p.display_name]))
  }

  const ROLE_ORDER: Record<CircleRole, number> = { owner: 0, teacher: 1, parent: 2, student: 3, member: 4 }
  const withNames: CircleTeacher[] = visibleMembers
    .map((m) => ({
      user_id: m.user_id,
      role: m.role,
      display_name:
        profilesById.get(m.user_id) || (m.role === 'owner' || m.role === 'teacher' ? 'Teacher' : 'Member'),
    }))
    .sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.display_name.localeCompare(b.display_name))

  const teachers = withNames.filter((m) => m.role === 'owner' || m.role === 'teacher')

  // Resolve linked mosque
  let mosque: { id: string; name: string; slug: string } | null = null
  if (circle.mosque_id) {
    const { data: m } = await db
      .from('mosques')
      .select('id, name, slug')
      .eq('id', circle.mosque_id)
      .maybeSingle()
    if (m) mosque = m
  }

  // Resolve caller's own guardian children in this circle (if any)
  let myChildren: Array<{ id: string; display_name: string }> = []
  if (!isStaff && myRole) {
    const { data: visibleStudents } = await db
      .from('students')
      .select('id, display_name')
      .eq('circle_id', circleId)
      .order('display_name', { ascending: true })
    myChildren = visibleStudents ?? []
  }

  return {
    circle,
    myRole,
    isStaff,
    mosque,
    teachers,
    members: withNames,
    myChildren,
  }
}

/** The `circles.settings` JSON for a circle type (same shape create and edit write). */
export function buildCircleSettings(
  values:
    | { type: 'learning'; settings: NonNullable<Extract<CreateCircleValues, { type: 'learning' }>['settings']> }
    | { type: 'friends'; settings: NonNullable<Extract<CreateCircleValues, { type: 'friends' }>['settings']> },
): { [key: string]: Json | undefined } {
  if (values.type === 'learning') {
    return {
      attendance: values.settings.attendance,
      progress: values.settings.progress,
      grades: values.settings.grades,
      parent_notes: values.settings.parent_notes,
      heatmap: values.settings.heatmap,
      heatmap_goal: values.settings.heatmap_goal,
    }
  }
  // Same shape as the create_circle default for friends circles.
  return {
    chat: values.settings.chat,
    habit: null,
    heatmap: values.settings.heatmap,
    heatmap_goal: values.settings.heatmap_goal,
  }
}

export async function createCircle(
  db: DB,
  values: CreateCircleValues,
): Promise<CircleRow> {
  let settingsJson: Json | undefined
  if (values.type === 'learning' && values.settings) {
    settingsJson = buildCircleSettings({ type: 'learning', settings: values.settings })
  } else if (values.type === 'friends' && values.settings) {
    settingsJson = buildCircleSettings({ type: 'friends', settings: values.settings })
  }

  const { data, error } = await db.rpc('create_circle', {
    p_type: values.type,
    p_name: values.name,
    p_description: values.description ?? undefined,
    p_mosque: values.mosque_id ?? undefined,
    p_settings: settingsJson,
    p_listed: Boolean(values.mosque_id && values.listed),
  })

  if (error) {
    throw new Error(error.message)
  }

  return data
}

/**
 * Renames / re-describes a circle and replaces its settings. RLS allows staff (owner or
 * teacher); a refused update changes no row instead of erroring, so that is reported.
 */
export async function updateCircle(
  db: DB,
  circleId: string,
  values: UpdateCircleValues,
): Promise<void> {
  const settings =
    values.type === 'learning'
      ? buildCircleSettings({ type: 'learning', settings: values.settings })
      : buildCircleSettings({ type: 'friends', settings: values.settings })

  const { data, error } = await db
    .from('circles')
    .update({ name: values.name, description: values.description, settings })
    .eq('id', circleId)
    .select('id')

  if (error) throw new Error(error.message)
  if (!data || data.length === 0) throw new Error('Not allowed to edit this circle.')
}

/**
 * Deletes a circle; members, students, sessions, progress, chat and check-ins cascade.
 * RLS allows only the owner; a refused delete removes no row, which is reported.
 */
export async function deleteCircle(db: DB, circleId: string): Promise<void> {
  const { data, error } = await db.from('circles').delete().eq('id', circleId).select('id')
  if (error) throw new Error(error.message)
  if (!data || data.length === 0) throw new Error('Not allowed to delete this circle.')
}

export async function createInvite(
  db: DB,
  values: CreateInviteValues,
): Promise<CircleInviteRow> {
  const expiresAt = values.expires_in_days
    ? new Date(Date.now() + values.expires_in_days * 24 * 60 * 60 * 1000).toISOString()
    : null

  const { data, error } = await db
    .from('circle_invites')
    .insert({
      circle_id: values.circle_id,
      role: values.role,
      student_id: values.role === 'parent' ? (values.student_id ?? null) : null,
      expires_at: expiresAt,
    })
    .select('*')
    .single()

  if (error) {
    throw new Error(`Failed to create invite: ${error.message}`)
  }

  return data
}

export async function listInvites(
  db: DB,
  circleId: string,
): Promise<CircleInviteWithStudent[]> {
  if (!isUuid(circleId)) return []

  const { data: invites, error } = await db
    .from('circle_invites')
    .select('*')
    .eq('circle_id', circleId)
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(`Failed to list invites: ${error.message}`)
  }

  const studentIds = Array.from(
    new Set((invites ?? []).map((i) => i.student_id).filter((id): id is string => Boolean(id))),
  )

  let namesById = new Map<string, string>()
  if (studentIds.length > 0) {
    const { data: students } = await db
      .from('students')
      .select('id, display_name')
      .in('id', studentIds)
    namesById = new Map((students ?? []).map((s) => [s.id, s.display_name]))
  }

  return (invites ?? []).map((inv) => ({
    ...inv,
    student_name: inv.student_id ? (namesById.get(inv.student_id) ?? null) : null,
  }))
}

export async function revokeInvite(db: DB, code: string): Promise<void> {
  const { error } = await db.from('circle_invites').delete().eq('code', code)
  if (error) {
    throw new Error(`Failed to revoke invite: ${error.message}`)
  }
}

export async function getInvitePreview(
  db: DB,
  code: string,
): Promise<InvitePreviewRow | null> {
  const trimmed = code.trim()
  if (!trimmed) return null

  const { data, error } = await db.rpc('invite_preview', { p_code: trimmed })
  if (error) {
    throw new Error(`Failed to preview invite: ${error.message}`)
  }

  return data?.[0] ?? null
}

export async function acceptInvite(db: DB, code: string): Promise<string> {
  const { data, error } = await db.rpc('accept_invite', { p_code: code.trim() })
  if (error) {
    throw new Error(error.message)
  }

  return data
}
