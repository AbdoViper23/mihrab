'use server'

import { revalidatePath } from 'next/cache'
import { createClient, getSessionUser, isSupabaseConfigured } from '@/lib/supabase/server'
import { getChatUnreadTotal } from '@/core/chat-inbox'
import {
  acceptInvite,
  createCircle,
  createInvite,
  deleteCircle,
  getInvitePreview,
  revokeInvite,
  updateCircle,
  type CircleInviteRow,
  type CircleRow,
} from '@/core/circles'
import {
  addStudent,
  getGuardianStudentInCircle,
  removeStudent,
  renameStudent,
  type StudentRow,
} from '@/core/students'
import {
  addProgress,
  getOrCreateTodaySession,
  markStudentNotificationsRead,
  saveAttendance,
  sendMessage,
  type StudentMessageRow,
} from '@/core/progress'
import {
  deleteCircleMessage,
  markChatRead,
  sendCircleMessage,
  toggleCircleReaction,
  type CircleMessageRow,
} from '@/core/circle-chat'
import {
  setCircleHeatmapVisibility,
  toggleCircleCheckin,
} from '@/core/heatmap'
import {
  setHeatmapVisibilitySchema,
  toggleCheckinSchema,
  type SetHeatmapVisibilityInput,
  type ToggleCheckinInput,
} from '@/core/schemas/heatmap'
import { isUuid } from '@/core/mosques'
import {
  deleteCircleMessageSchema,
  sendCircleMessageSchema,
  toggleCircleReactionSchema,
  type DeleteCircleMessageInput,
  type SendCircleMessageInput,
  type ToggleCircleReactionInput,
} from '@/core/schemas/circle-chat'
import {
  acceptInviteSchema,
  createCircleSchema,
  createInviteSchema,
  studentNameSchema,
  updateCircleSchema,
  type CreateCircleInput,
  type CreateInviteInput,
  type UpdateCircleInput,
} from '@/core/schemas/circles'
import {
  saveSessionRecordsSchema,
  sendMessageSchema,
  type SaveSessionRecordsInput,
} from '@/core/schemas/progress'

export type CircleActionResult<T = null> =
  | { ok: true; data: T }
  | {
      ok: false
      error: string
      code?: 'UNAUTHENTICATED' | 'INVALID_CODE' | 'EXPIRED' | 'ALREADY_USED' | 'FORBIDDEN'
    }

export async function createCircleAction(
  input: CreateCircleInput,
): Promise<CircleActionResult<CircleRow>> {
  const parsed = createCircleSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid circle details' }
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { ok: false, error: 'Please sign in first.', code: 'UNAUTHENTICATED' }
    }

    const circle = await createCircle(supabase, parsed.data)
    revalidatePath('/circles')
    revalidatePath('/me')
    return { ok: true, data: circle }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create circle'
    return { ok: false, error: message }
  }
}

/** Edit a circle's name, description and settings (owner or teacher; RLS enforces it). */
export async function updateCircleAction(
  circleId: string,
  input: UpdateCircleInput,
): Promise<CircleActionResult<null>> {
  if (!isUuid(circleId)) {
    return { ok: false, error: 'Invalid circle id' }
  }
  const parsed = updateCircleSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid circle details' }
  }
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return { ok: false, error: 'Please sign in first.', code: 'UNAUTHENTICATED' }
    }

    // The type picks the settings shape and can't change: it must match the circle.
    const { data: current, error: typeErr } = await supabase
      .from('circles')
      .select('type')
      .eq('id', circleId)
      .maybeSingle()
    if (typeErr) throw new Error(typeErr.message)
    if (!current) return { ok: false, error: 'Circle not found.', code: 'FORBIDDEN' }
    if (current.type !== parsed.data.type) {
      return { ok: false, error: 'The circle type cannot be changed.' }
    }

    await updateCircle(supabase, circleId, parsed.data)
    revalidatePath(`/circles/${circleId}`)
    revalidatePath('/circles')
    revalidatePath('/me')
    return { ok: true, data: null }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update circle'
    return { ok: false, error: message }
  }
}

/** Delete a circle and everything in it (owner only; RLS enforces it). */
export async function deleteCircleAction(circleId: string): Promise<CircleActionResult<null>> {
  if (!isUuid(circleId)) {
    return { ok: false, error: 'Invalid circle id' }
  }
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return { ok: false, error: 'Please sign in first.', code: 'UNAUTHENTICATED' }
    }

    await deleteCircle(supabase, circleId)
    revalidatePath('/circles')
    revalidatePath('/me')
    return { ok: true, data: null }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete circle'
    return { ok: false, error: message }
  }
}

export async function addStudentAction(
  circleId: string,
  displayName: string,
): Promise<CircleActionResult<StudentRow>> {
  if (!isUuid(circleId)) {
    return { ok: false, error: 'Invalid circle' }
  }

  const parsed = studentNameSchema.safeParse({ display_name: displayName })
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid student name' }
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { ok: false, error: 'Please sign in first.', code: 'UNAUTHENTICATED' }
    }

    const student = await addStudent(supabase, circleId, parsed.data.display_name)
    revalidatePath(`/circles/${circleId}`)
    return { ok: true, data: student }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to add student'
    return { ok: false, error: message }
  }
}

export async function renameStudentAction(
  circleId: string,
  studentId: string,
  displayName: string,
): Promise<CircleActionResult<StudentRow>> {
  if (!isUuid(circleId) || !isUuid(studentId)) {
    return { ok: false, error: 'Invalid student' }
  }

  const parsed = studentNameSchema.safeParse({ display_name: displayName })
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid student name' }
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { ok: false, error: 'Please sign in first.', code: 'UNAUTHENTICATED' }
    }

    const student = await renameStudent(supabase, studentId, parsed.data.display_name)
    revalidatePath(`/circles/${circleId}`)
    revalidatePath(`/circles/${circleId}/students/${studentId}`)
    return { ok: true, data: student }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to rename student'
    return { ok: false, error: message }
  }
}

export async function removeStudentAction(
  circleId: string,
  studentId: string,
): Promise<CircleActionResult<null>> {
  if (!isUuid(circleId) || !isUuid(studentId)) {
    return { ok: false, error: 'Invalid student' }
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { ok: false, error: 'Please sign in first.', code: 'UNAUTHENTICATED' }
    }

    await removeStudent(supabase, studentId)
    revalidatePath(`/circles/${circleId}`)
    return { ok: true, data: null }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to remove student'
    return { ok: false, error: message }
  }
}

export async function createInviteAction(
  input: CreateInviteInput,
): Promise<CircleActionResult<CircleInviteRow>> {
  const parsed = createInviteSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid invite' }
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { ok: false, error: 'Please sign in first.', code: 'UNAUTHENTICATED' }
    }

    const invite = await createInvite(supabase, parsed.data)
    revalidatePath(`/circles/${parsed.data.circle_id}`)
    return { ok: true, data: invite }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create invite'
    return { ok: false, error: message }
  }
}

export async function revokeInviteAction(
  circleId: string,
  code: string,
): Promise<CircleActionResult<null>> {
  if (!isUuid(circleId) || !code.trim()) {
    return { ok: false, error: 'Invalid invite' }
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { ok: false, error: 'Please sign in first.', code: 'UNAUTHENTICATED' }
    }

    await revokeInvite(supabase, code.trim())
    revalidatePath(`/circles/${circleId}`)
    return { ok: true, data: null }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to revoke invite'
    return { ok: false, error: message }
  }
}

export async function acceptInviteAction(
  code: string,
): Promise<CircleActionResult<{ circleId: string; redirectTo: string }>> {
  const parsed = acceptInviteSchema.safeParse({ code })
  if (!parsed.success) {
    return { ok: false, error: 'Invalid invite code.', code: 'INVALID_CODE' }
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { ok: false, error: 'Please sign in first.', code: 'UNAUTHENTICATED' }
    }

    const preview = await getInvitePreview(supabase, parsed.data.code)
    const circleId = await acceptInvite(supabase, parsed.data.code)

    let redirectTo = `/circles/${circleId}`
    if (preview?.role === 'parent') {
      const studentId = await getGuardianStudentInCircle(supabase, circleId, user.id)
      if (studentId) {
        redirectTo = `/circles/${circleId}/students/${studentId}`
      }
    }

    revalidatePath('/circles')
    revalidatePath('/me')
    revalidatePath(`/circles/${circleId}`)

    return { ok: true, data: { circleId, redirectTo } }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not accept invite'
    if (/invalid code/i.test(message)) {
      return { ok: false, error: message, code: 'INVALID_CODE' }
    }
    if (/expired/i.test(message)) {
      return { ok: false, error: message, code: 'EXPIRED' }
    }
    if (/already used/i.test(message)) {
      return { ok: false, error: message, code: 'ALREADY_USED' }
    }
    return { ok: false, error: message }
  }
}

export async function saveSessionAction(
  input: SaveSessionRecordsInput,
): Promise<CircleActionResult<{ sessionId: string; progressCount: number }>> {
  const parsed = saveSessionRecordsSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid session records',
    }
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { ok: false, error: 'Please sign in first.', code: 'UNAUTHENTICATED' }
    }

    const session = await getOrCreateTodaySession(
      supabase,
      parsed.data.circle_id,
      parsed.data.session_date,
      parsed.data.session_title,
    )

    if (parsed.data.attendance.length > 0) {
      await saveAttendance(supabase, session.id, parsed.data.attendance)
    }

    for (const entry of parsed.data.progress) {
      await addProgress(supabase, {
        ...entry,
        session_id: session.id,
      })
    }

    revalidatePath(`/circles/${parsed.data.circle_id}`)
    const touchedStudents = new Set([
      ...parsed.data.attendance.map((a) => a.student_id),
      ...parsed.data.progress.map((p) => p.student_id),
    ])
    for (const studentId of touchedStudents) {
      revalidatePath(`/circles/${parsed.data.circle_id}/students/${studentId}`)
    }
    revalidatePath('/circles')
    revalidatePath('/me')

    return {
      ok: true,
      data: { sessionId: session.id, progressCount: parsed.data.progress.length },
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to save session'
    return { ok: false, error: message }
  }
}

export async function sendMessageAction(
  circleId: string,
  studentId: string,
  body: string,
  messageId?: string,
): Promise<CircleActionResult<StudentMessageRow>> {
  if (!isUuid(circleId) || !isUuid(studentId) || (messageId !== undefined && !isUuid(messageId))) {
    return { ok: false, error: 'Invalid student' }
  }

  const parsed = sendMessageSchema.safeParse({ student_id: studentId, body })
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid message' }
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { ok: false, error: 'Please sign in first.', code: 'UNAUTHENTICATED' }
    }

    const msg = await sendMessage(supabase, studentId, parsed.data.body, { id: messageId })
    // The sender has read their own thread.
    await markChatRead(supabase, studentId)
    revalidatePath(`/circles/${circleId}/students/${studentId}`)
    revalidatePath('/circles')
    revalidatePath('/me')
    return { ok: true, data: msg }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to send message'
    return { ok: false, error: message }
  }
}

export async function sendCircleMessageAction(
  input: SendCircleMessageInput,
): Promise<CircleActionResult<CircleMessageRow>> {
  const parsed = sendCircleMessageSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid message' }
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { ok: false, error: 'Please sign in first.', code: 'UNAUTHENTICATED' }
    }

    const msg = await sendCircleMessage(supabase, parsed.data.circle_id, parsed.data.body, {
      id: parsed.data.id,
      replyTo: parsed.data.reply_to ?? null,
    })
    await markChatRead(supabase, parsed.data.circle_id)
    revalidatePath(`/circles/${parsed.data.circle_id}`)
    revalidatePath('/circles')
    return { ok: true, data: msg }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to send message'
    return { ok: false, error: message }
  }
}

export async function deleteCircleMessageAction(
  input: DeleteCircleMessageInput,
): Promise<CircleActionResult<null>> {
  const parsed = deleteCircleMessageSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid message' }
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { ok: false, error: 'Please sign in first.', code: 'UNAUTHENTICATED' }
    }

    await deleteCircleMessage(supabase, parsed.data.message_id)
    revalidatePath(`/circles/${parsed.data.circle_id}`)
    return { ok: true, data: null }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete message'
    return { ok: false, error: message }
  }
}

export async function toggleCircleReactionAction(
  input: ToggleCircleReactionInput,
): Promise<CircleActionResult<{ active: boolean }>> {
  const parsed = toggleCircleReactionSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid reaction' }
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { ok: false, error: 'Please sign in first.', code: 'UNAUTHENTICATED' }
    }

    const result = await toggleCircleReaction(
      supabase,
      parsed.data.message_id,
      user.id,
      parsed.data.reaction,
    )
    revalidatePath(`/circles/${parsed.data.circle_id}`)
    return { ok: true, data: result }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update reaction'
    return { ok: false, error: message }
  }
}

export async function toggleCircleCheckinAction(
  input: ToggleCheckinInput,
): Promise<CircleActionResult<{ checkedIn: boolean }>> {
  const parsed = toggleCheckinSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid check-in' }
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { ok: false, error: 'Please sign in first.', code: 'UNAUTHENTICATED' }
    }

    const result = await toggleCircleCheckin(
      supabase,
      parsed.data.circle_id,
      user.id,
      parsed.data.checkin_date,
    )
    revalidatePath(`/circles/${parsed.data.circle_id}`)
    revalidatePath('/me')
    return { ok: true, data: result }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to save check-in'
    return { ok: false, error: message }
  }
}

export async function setCircleHeatmapVisibilityAction(
  input: SetHeatmapVisibilityInput,
): Promise<CircleActionResult<{ visible: boolean }>> {
  const parsed = setHeatmapVisibilitySchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid visibility setting' }
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { ok: false, error: 'Please sign in first.', code: 'UNAUTHENTICATED' }
    }

    await setCircleHeatmapVisibility(
      supabase,
      parsed.data.circle_id,
      user.id,
      parsed.data.visible,
    )
    revalidatePath(`/circles/${parsed.data.circle_id}`)
    revalidatePath('/me')
    return { ok: true, data: { visible: parsed.data.visible } }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update visibility'
    return { ok: false, error: message }
  }
}




/** Mark a conversation (circle group chat or a student thread) read. Fails soft. */
export async function markChatReadAction(threadId: string): Promise<void> {
  if (!isUuid(threadId) || !isSupabaseConfigured()) return
  try {
    const supabase = await createClient()
    await markChatRead(supabase, threadId)
  } catch {
    // Unread counts are a nicety; never surface this.
  }
}

/** Unread messages for the Circles tab badge (group chats + teacher–parent threads). */
export async function getChatUnreadAction(): Promise<number> {
  if (!isSupabaseConfigured()) return 0
  try {
    const supabase = await createClient()
    const user = await getSessionUser()
    if (!user) return 0
    return await getChatUnreadTotal(supabase, user.id)
  } catch {
    return 0
  }
}

/** The private teacher–parent thread is open: its message notifications and pointer are read. */
export async function markThreadReadAction(circleId: string, studentId: string): Promise<void> {
  if (!isUuid(circleId) || !isUuid(studentId) || !isSupabaseConfigured()) return
  try {
    const supabase = await createClient()
    await Promise.all([
      markStudentNotificationsRead(supabase, circleId, studentId, 'messages'),
      markChatRead(supabase, studentId),
    ])
  } catch {
    // Unread counts are a nicety; never surface this.
  }
}
