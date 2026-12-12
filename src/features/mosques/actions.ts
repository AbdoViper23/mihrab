'use server'

import { revalidatePath } from 'next/cache'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import {
  addMosqueAdmin,
  claimMosque,
  createMosque,
  isUuid,
  removeMosqueAdmin,
  updateMosqueInfo,
  type MosqueRow,
} from '@/core/mosques'
import {
  addMosqueAdminSchema,
  claimMosqueSchema,
  createMosqueSchema,
  updateMosqueInfoSchema,
  type AddMosqueAdminInput,
  type ClaimMosqueInput,
  type CreateMosqueInput,
  type UpdateMosqueInfoInput,
} from '@/core/schemas/mosques'

export type MosqueActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string; code?: 'ALREADY_CLAIMED' | 'USER_NOT_FOUND' | 'FORBIDDEN' | 'UNAUTHENTICATED' }

export async function createMosqueAction(
  input: CreateMosqueInput,
): Promise<MosqueActionResult<{ id: string; slug: string }>> {
  const parsed = createMosqueSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid mosque details' }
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

    const mosque = await createMosque(supabase, parsed.data)
    revalidatePath('/manage')
    revalidatePath('/me')
    revalidatePath(`/mosques/${mosque.slug}`)

    return { ok: true, data: { id: mosque.id, slug: mosque.slug } }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create mosque'
    return { ok: false, error: message }
  }
}

export async function claimMosqueAction(
  input: ClaimMosqueInput,
  slug?: string,
): Promise<MosqueActionResult<{ mosqueId: string }>> {
  const parsed = claimMosqueSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid claim request' }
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

    await claimMosque(supabase, parsed.data.mosque_id, parsed.data.message)

    revalidatePath('/manage')
    revalidatePath('/me')
    revalidatePath(`/manage/mosques/${parsed.data.mosque_id}`)
    if (slug) {
      revalidatePath(`/mosques/${slug}`)
      revalidatePath(`/mosques/${slug}/claim`)
    }

    return { ok: true, data: { mosqueId: parsed.data.mosque_id } }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to claim mosque'
    if (message.toLowerCase().includes('already claimed')) {
      return { ok: false, error: message, code: 'ALREADY_CLAIMED' }
    }
    return { ok: false, error: message }
  }
}

export async function updateMosqueInfoAction(
  mosqueId: string,
  input: UpdateMosqueInfoInput,
): Promise<MosqueActionResult<MosqueRow>> {
  if (!isUuid(mosqueId)) {
    return { ok: false, error: 'Invalid mosque ID' }
  }

  const parsed = updateMosqueInfoSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid mosque details' }
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    const updated = await updateMosqueInfo(supabase, mosqueId, parsed.data)

    revalidatePath(`/manage/mosques/${mosqueId}`)
    revalidatePath(`/mosques/${updated.slug}`)
    revalidatePath('/manage')

    return { ok: true, data: updated }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update mosque'
    return { ok: false, error: message }
  }
}

export async function addMosqueAdminAction(
  input: AddMosqueAdminInput,
): Promise<MosqueActionResult<null>> {
  const parsed = addMosqueAdminSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid email' }
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    await addMosqueAdmin(supabase, parsed.data.mosque_id, parsed.data.email)

    revalidatePath(`/manage/mosques/${parsed.data.mosque_id}`)
    return { ok: true, data: null }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to add admin'
    const lower = message.toLowerCase()
    if (lower.includes('no user with that email')) {
      return { ok: false, error: message, code: 'USER_NOT_FOUND' }
    }
    if (lower.includes('forbidden')) {
      return { ok: false, error: message, code: 'FORBIDDEN' }
    }
    return { ok: false, error: message }
  }
}

export async function removeMosqueAdminAction(
  mosqueId: string,
  userId: string,
): Promise<MosqueActionResult<null>> {
  if (!isUuid(mosqueId) || !isUuid(userId)) {
    return { ok: false, error: 'Invalid identifier' }
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    await removeMosqueAdmin(supabase, mosqueId, userId)
    revalidatePath(`/manage/mosques/${mosqueId}`)
    return { ok: true, data: null }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to remove admin'
    return { ok: false, error: message }
  }
}
