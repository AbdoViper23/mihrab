'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { BellIcon } from '@phosphor-icons/react/dist/ssr'
import { toast } from 'sonner'
import type { NotificationRow } from '@/core/notifications'
import { createClient } from '@/lib/supabase/client'
import { authorizeRealtime } from '@/lib/supabase/realtime'
import { cn } from '@/lib/utils'
import { formatNotificationBody, formatNotificationTitle } from './notification-text'

export const NOTIFICATIONS_READ_EVENT = 'mihrab:notifications-read'
/** Dispatched on window with `detail: NotificationRow` for each realtime INSERT (the Activity list listens). */
export const NOTIFICATION_RECEIVED_EVENT = 'mihrab:notification-received'

interface NotificationBellProps {
  userId: string | null
  initialUnreadCount: number
}

/**
 * Live unread count: starts from the server count, follows realtime INSERTs on the user's
 * notifications (with a toast each) and NOTIFICATIONS_READ_EVENT from the list page.
 * Call it once per page (AppNav does): every call opens its own realtime channel.
 */
export function useUnreadNotifications(userId: string | null, initialUnreadCount: number): number {
  const router = useRouter()
  const tNotif = useTranslations('notifications')
  const [unread, setUnread] = useState(initialUnreadCount)

  useEffect(() => {
    setUnread(initialUnreadCount)
  }, [initialUnreadCount])

  useEffect(() => {
    function onNotificationsRead(event: Event) {
      const detail = (event as CustomEvent<{ delta?: number; all?: boolean }>).detail
      if (detail?.all) {
        setUnread(0)
      } else if (typeof detail?.delta === 'number') {
        setUnread((prev) => Math.max(0, prev - detail.delta!))
      }
    }

    window.addEventListener(NOTIFICATIONS_READ_EVENT, onNotificationsRead)
    return () => window.removeEventListener(NOTIFICATIONS_READ_EVENT, onNotificationsRead)
  }, [])

  useEffect(() => {
    const configured = Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    )
    if (!userId || !configured) return

    const supabase = createClient()
    let channel: ReturnType<typeof supabase.channel> | null = null
    let cancelled = false
    // Subscribe only once Realtime carries the user's token (see authorizeRealtime).
    void authorizeRealtime(supabase).then(() => {
      if (cancelled) return
      channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const row = payload.new as NotificationRow
          window.dispatchEvent(new CustomEvent(NOTIFICATION_RECEIVED_EVENT, { detail: row }))
          // A message in the chat you're looking at: the chat marks it read, so no toast/badge.
          if (row.type === 'message.new' && row.link === window.location.pathname) return
          setUnread((prev) => prev + 1)

          const title = formatNotificationTitle(row, (key, values) =>
            tNotif(key as Parameters<typeof tNotif>[0], values),
          )
          const body = formatNotificationBody(row)

          toast(title, {
            description: body ?? undefined,
            action: row.link
              ? {
                  label: tNotif('open'),
                  onClick: () => router.push(row.link!),
                }
              : undefined,
          })
        },
      )
      .subscribe()
    })

    return () => {
      cancelled = true
      if (channel) void supabase.removeChannel(channel)
    }
  }, [userId, router, tNotif])

  return unread
}

/** Small count badge (gold fill, navy text) for the Activity icon. */
export function UnreadBadge({ count, className }: { count: number; className?: string }) {
  const tCommon = useTranslations('common.nav')
  if (count <= 0) return null
  return (
    <span
      aria-label={tCommon('unread', { count })}
      className={cn(
        'absolute -top-1 start-[15px] h-[18px] min-w-[18px] rounded-full bg-gold px-[5px] text-center text-[11px] font-semibold leading-[18px] text-ink shadow-[0_0_0_2px_var(--background)]',
        className,
      )}
    >
      {count > 99 ? '99+' : count}
    </span>
  )
}

/** Standalone bell link with its own subscription. Not used by the shell (AppNav uses the hook). */
export function NotificationBell({ userId, initialUnreadCount }: NotificationBellProps) {
  const pathname = usePathname()
  const tCommon = useTranslations('common')
  const unread = useUnreadNotifications(userId, initialUnreadCount)
  const active = pathname === '/notifications' || pathname.startsWith('/notifications/')

  return (
    <Link
      href="/notifications"
      aria-label={tCommon('nav.notifications')}
      aria-current={active ? 'page' : undefined}
      className="relative grid size-11 place-items-center rounded-full text-ink hover:bg-black/5"
    >
      <span className="relative grid place-items-center">
        <BellIcon weight={active ? 'fill' : 'regular'} className="size-[26px]" />
        <UnreadBadge count={unread} />
      </span>
    </Link>
  )
}
