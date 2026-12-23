'use server'

import { revalidatePath } from 'next/cache'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { isUuid, type LessonSeriesRow } from '@/core/mosques'
import {
  createLessonSeries,
  setLessonSeriesActive,
  updateLessonSeries,
  type LessonSessionRow,
  type ResourceRow,
} from '@/core/lessons'
import {
  attachExternalResource,
  createFileResource,
  createLessonSession,
  createUploadedRecording,
  deleteLessonSession,
  deleteResource,
  updateLessonSession,
} from '@/core/library'
import { lessonSeriesSchema, type LessonSeriesInput } from '@/core/schemas/lessons'
import {
  attachResourceLinkSchema,
  buildLessonFilePath,
  isAllowedLessonFile,
  lessonSessionSchema,
  MAX_LESSON_FILE_BYTES,
  uploadLessonFileMetaSchema,
  type AttachResourceLinkInput,
  type LessonSessionInput,
} from '@/core/schemas/library'
import { isAudioPathFor } from '@/core/media'

export type LessonActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string }

export async function createLessonSeriesAction(
  mosqueId: string,
  mosqueSlug: string,
  input: LessonSeriesInput,
): Promise<LessonActionResult<LessonSeriesRow>> {
  if (!isUuid(mosqueId)) {
    return { ok: false, error: 'Invalid mosque ID' }
  }

  const parsed = lessonSeriesSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid lesson details' }
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    const created = await createLessonSeries(supabase, mosqueId, parsed.data)

    revalidatePath(`/manage/mosques/${mosqueId}`)
    revalidatePath(`/mosques/${mosqueSlug}`)
    revalidatePath(`/lessons/${created.id}`)
    revalidatePath('/')

    return { ok: true, data: created }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create lesson series'
    return { ok: false, error: message }
  }
}

export async function updateLessonSeriesAction(
  seriesId: string,
  mosqueId: string,
  mosqueSlug: string,
  input: LessonSeriesInput,
): Promise<LessonActionResult<LessonSeriesRow>> {
  if (!isUuid(seriesId) || !isUuid(mosqueId)) {
    return { ok: false, error: 'Invalid identifier' }
  }

  const parsed = lessonSeriesSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid lesson details' }
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    const updated = await updateLessonSeries(supabase, seriesId, parsed.data)

    revalidatePath(`/manage/mosques/${mosqueId}`)
    revalidatePath(`/mosques/${mosqueSlug}`)
    revalidatePath(`/lessons/${seriesId}`)
    revalidatePath('/')

    return { ok: true, data: updated }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update lesson series'
    return { ok: false, error: message }
  }
}

export async function toggleLessonSeriesActiveAction(
  seriesId: string,
  mosqueId: string,
  mosqueSlug: string,
  isActive: boolean,
): Promise<LessonActionResult<LessonSeriesRow>> {
  if (!isUuid(seriesId) || !isUuid(mosqueId)) {
    return { ok: false, error: 'Invalid identifier' }
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    const updated = await setLessonSeriesActive(supabase, seriesId, isActive)

    revalidatePath(`/manage/mosques/${mosqueId}`)
    revalidatePath(`/mosques/${mosqueSlug}`)
    revalidatePath(`/lessons/${seriesId}`)
    revalidatePath('/')

    return { ok: true, data: updated }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update lesson status'
    return { ok: false, error: message }
  }
}

export async function createLessonSessionAction(
  seriesId: string,
  input: LessonSessionInput,
): Promise<LessonActionResult<LessonSessionRow>> {
  if (!isUuid(seriesId)) {
    return { ok: false, error: 'Invalid lesson ID' }
  }

  const parsed = lessonSessionSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid session details' }
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    const created = await createLessonSession(supabase, seriesId, parsed.data)

    revalidatePath(`/manage/lessons/${seriesId}`)
    revalidatePath(`/lessons/${seriesId}`)

    return { ok: true, data: created }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create session'
    return { ok: false, error: message }
  }
}

export async function updateLessonSessionAction(
  sessionId: string,
  seriesId: string,
  input: LessonSessionInput,
): Promise<LessonActionResult<LessonSessionRow>> {
  if (!isUuid(sessionId) || !isUuid(seriesId)) {
    return { ok: false, error: 'Invalid identifier' }
  }

  const parsed = lessonSessionSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid session details' }
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    const updated = await updateLessonSession(supabase, sessionId, parsed.data)

    revalidatePath(`/manage/lessons/${seriesId}`)
    revalidatePath(`/lessons/${seriesId}`)

    return { ok: true, data: updated }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update session'
    return { ok: false, error: message }
  }
}

export async function deleteLessonSessionAction(
  sessionId: string,
  seriesId: string,
): Promise<LessonActionResult<null>> {
  if (!isUuid(sessionId) || !isUuid(seriesId)) {
    return { ok: false, error: 'Invalid identifier' }
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    await deleteLessonSession(supabase, sessionId)

    revalidatePath(`/manage/lessons/${seriesId}`)
    revalidatePath(`/lessons/${seriesId}`)
    revalidatePath('/library')

    return { ok: true, data: null }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete session'
    return { ok: false, error: message }
  }
}

export async function attachResourceLinkAction(
  seriesId: string,
  sessionId: string | null,
  input: AttachResourceLinkInput,
): Promise<LessonActionResult<ResourceRow>> {
  if (!isUuid(seriesId) || (sessionId !== null && !isUuid(sessionId))) {
    return { ok: false, error: 'Invalid identifier' }
  }

  const parsed = attachResourceLinkSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid resource link' }
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    const created = await attachExternalResource(supabase, {
      seriesId,
      sessionId,
      kind: parsed.data.kind,
      title: parsed.data.title,
      url: parsed.data.url,
    })

    revalidatePath(`/manage/lessons/${seriesId}`)
    revalidatePath(`/lessons/${seriesId}`)
    revalidatePath('/library')

    return { ok: true, data: created }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to attach resource'
    return { ok: false, error: message }
  }
}

/**
 * Records an audio file the browser already uploaded to storage (straight from the device,
 * with a progress bar: lesson audio is too big to pass through a server action). Checks the
 * path belongs to this series and the object exists; RLS checks the caller is a mosque admin.
 * Error strings are codes the dialog translates.
 */
export async function createUploadedRecordingAction(
  seriesId: string,
  sessionId: string | null,
  input: { title: string; storagePath: string },
): Promise<LessonActionResult<ResourceRow>> {
  if (!isUuid(seriesId) || (sessionId !== null && !isUuid(sessionId))) {
    return { ok: false, error: 'invalid' }
  }
  const meta = uploadLessonFileMetaSchema.safeParse({ title: input.title })
  if (!meta.success) {
    return { ok: false, error: 'title' }
  }
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'failed' }
  }

  try {
    const supabase = await createClient()
    const { data: series } = await supabase
      .from('lesson_series')
      .select('id, mosque_id')
      .eq('id', seriesId)
      .maybeSingle()
    if (!series || !isAudioPathFor(input.storagePath, series.mosque_id, seriesId)) {
      return { ok: false, error: 'invalid' }
    }

    const folder = input.storagePath.slice(0, input.storagePath.lastIndexOf('/'))
    const name = input.storagePath.slice(folder.length + 1)
    const { data: found } = await supabase.storage.from('lesson-files').list(folder, { search: name, limit: 1 })
    if (!found?.some((object) => object.name === name)) {
      return { ok: false, error: 'missing' }
    }

    let created: ResourceRow
    try {
      created = await createUploadedRecording(supabase, {
        seriesId,
        sessionId,
        title: meta.data.title,
        storagePath: input.storagePath,
      })
    } catch (err) {
      // Don't leave an orphaned file behind when the row is refused.
      await supabase.storage.from('lesson-files').remove([input.storagePath])
      throw err
    }

    revalidatePath(`/manage/lessons/${seriesId}`)
    revalidatePath(`/lessons/${seriesId}`)
    revalidatePath('/library')
    revalidatePath('/')

    return { ok: true, data: created }
  } catch {
    return { ok: false, error: 'failed' }
  }
}

export async function uploadLessonFileAction(
  formData: FormData,
): Promise<LessonActionResult<ResourceRow>> {
  const mosqueId = String(formData.get('mosqueId') ?? '')
  const seriesId = String(formData.get('seriesId') ?? '')
  const rawSessionId = formData.get('sessionId')
  const sessionId = rawSessionId ? String(rawSessionId) : null
  const title = String(formData.get('title') ?? '')
  const file = formData.get('file')

  if (!isUuid(mosqueId) || !isUuid(seriesId) || (sessionId !== null && !isUuid(sessionId))) {
    return { ok: false, error: 'Invalid identifier' }
  }

  const metaParsed = uploadLessonFileMetaSchema.safeParse({ title })
  if (!metaParsed.success) {
    return { ok: false, error: metaParsed.error.issues[0]?.message ?? 'Invalid file title' }
  }

  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: 'Please select a file to upload' }
  }

  if (file.size > MAX_LESSON_FILE_BYTES) {
    return { ok: false, error: 'File must be 20 MB or smaller' }
  }

  if (!isAllowedLessonFile(file.name, file.type)) {
    return { ok: false, error: 'Only PDF, PPTX, and DOCX files are allowed' }
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    const storagePath = buildLessonFilePath(mosqueId, seriesId, crypto.randomUUID(), file.name)
    const buffer = new Uint8Array(await file.arrayBuffer())

    const { error: uploadError } = await supabase.storage
      .from('lesson-files')
      .upload(storagePath, buffer, {
        contentType: file.type || 'application/octet-stream',
        upsert: false,
      })

    if (uploadError) {
      return { ok: false, error: uploadError.message }
    }

    const created = await createFileResource(supabase, {
      seriesId,
      sessionId,
      title: metaParsed.data.title,
      storagePath,
    })

    revalidatePath(`/manage/lessons/${seriesId}`)
    revalidatePath(`/lessons/${seriesId}`)
    revalidatePath('/library')

    return { ok: true, data: created }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to upload file'
    return { ok: false, error: message }
  }
}

export async function deleteResourceAction(
  resourceId: string,
  seriesId: string,
): Promise<LessonActionResult<null>> {
  if (!isUuid(resourceId) || !isUuid(seriesId)) {
    return { ok: false, error: 'Invalid identifier' }
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    await deleteResource(supabase, resourceId)

    revalidatePath(`/manage/lessons/${seriesId}`)
    revalidatePath(`/lessons/${seriesId}`)
    revalidatePath('/library')

    return { ok: true, data: null }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete resource'
    return { ok: false, error: message }
  }
}
