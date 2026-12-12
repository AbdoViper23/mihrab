'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Bell } from 'lucide-react'
import { toast } from 'sonner'
import type { NotificationRow } from '@/core/notifications'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { formatNotificationBody, formatNotificationTitle } from './notification-text'

export const NOTIFICATIONS_READ_EVENT = 'mihrab:notifications-read'

interface NotificationBellProps {
  userId: string | null
  initialUnreadCount: number
}

export function NotificationBell({ userId, initialUnreadCount }: NotificationBellProps) {
  const pathname = usePathname()
  const router = useRouter()
  const tCommon = useTranslations('common')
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
    const channel = supabase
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

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [userId, router, tNotif])

  const active = pathname === '/notifications' || pathname.startsWith('/notifications/')
  const badgeText = unread > 99 ? '99+' : String(unread)

  return (
    <Button
      variant="ghost"
      size="icon"
      asChild
      aria-label={tCommon('nav.notifications')}
      className={cn(
        'relative text-muted-foreground hover:text-foreground',
        active && 'bg-primary/10 text-primary',
      )}
    >
      <Link href="/notifications">
        <Bell className="size-4" />
        {unread > 0 && (
          <span
            aria-label={`${unread} ${tNotif('unread')}`}
            className="absolute end-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-none text-destructive-foreground"
          >
            {badgeText}
          </span>
        )}
      </Link>
    </Button>
  )
}
