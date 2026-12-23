'use client'

import { getChatUnreadTotal } from '@/core/chat-inbox'
import { markChatRead } from '@/core/circle-chat'
import { markStudentNotificationsRead } from '@/core/progress'
import { createClient } from '@/lib/supabase/client'

/*
 * Read pointers and the tab badge go straight to Supabase from the browser (RLS: own rows),
 * not through server actions: Next runs a tab's server actions one at a time, so these
 * background calls would otherwise queue in front of the user's next send.
 */

export async function markChatReadClient(threadId: string): Promise<void> {
  try {
    await markChatRead(createClient(), threadId)
  } catch {
    // Unread counts are a nicety; never surface this.
  }
}

/** The private thread is open: its message notifications and its pointer are read. */
export async function markThreadReadClient(circleId: string, studentId: string): Promise<void> {
  try {
    const db = createClient()
    await Promise.all([
      markStudentNotificationsRead(db, circleId, studentId, 'messages'),
      markChatRead(db, studentId),
    ])
  } catch {
    // Same as above.
  }
}

export async function getChatUnreadClient(userId: string): Promise<number> {
  try {
    return await getChatUnreadTotal(createClient(), userId)
  } catch {
    return 0
  }
}
