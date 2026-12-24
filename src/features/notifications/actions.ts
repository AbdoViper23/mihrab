'use server'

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
    // No revalidatePath here: in Next 15 any revalidatePath in a server action wipes the whole
    // client router cache, and the '/' layout one re-rendered layout + page mid-navigation — on
    // every notification tap. The list and the bell already update optimistically
    // (NOTIFICATIONS_READ_EVENT), and /notifications re-renders after staleTimes.dynamic.
    return { ok: true, data: null }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update notifications'
    return { ok: false, error: message }
  }
}
