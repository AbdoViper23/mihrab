'use server'

import { revalidatePath } from 'next/cache'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { isUuid, type LessonSeriesRow } from '@/core/mosques'
import {
  createLessonSeries,
  setLessonSeriesActive,
  updateLessonSeries,
} from '@/core/lessons'
import { lessonSeriesSchema, type LessonSeriesInput } from '@/core/schemas/lessons'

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
