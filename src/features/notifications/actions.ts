'use server'

import { revalidatePath } from 'next/cache'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { markRead } from '@/core/notifications'

export type NotificationActionResult =
  | { ok: true; data: null }
  | { ok: false; error: string }

export async function markNotificationsReadAction(
  ids: number[] | 'all',
): Promise<NotificationActionResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' }
  }

  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { ok: false, error: 'Please sign in first.' }
    }

    await markRead(supabase, ids)
    revalidatePath('/notifications')
    revalidatePath('/', 'layout')
    return { ok: true, data: null }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update notifications'
    return { ok: false, error: message }
  }
}
