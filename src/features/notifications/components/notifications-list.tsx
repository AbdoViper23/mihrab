'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { Bell, CheckCheck, ChevronRight } from 'lucide-react'
import { toast } from 'sonner'
import { groupNotificationsByDay, type NotificationRow } from '@/core/notifications'
import { markNotificationsReadAction } from '@/features/notifications/actions'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { NOTIFICATIONS_READ_EVENT } from './notification-bell'
import { formatNotificationBody, formatNotificationTitle } from './notification-text'

interface NotificationsListProps {
  initialItems: NotificationRow[]
}

function getDayHeading(
  dayKey: string,
  locale: string,
  todayKey: string,
  yesterdayKey: string,
  t: (key: 'today' | 'yesterday') => string,
): string {
  if (dayKey === todayKey) return t('today')
  if (dayKey === yesterdayKey) return t('yesterday')
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(new Date(`${dayKey}T00:00:00Z`))
}

export function NotificationsList({ initialItems }: NotificationsListProps) {
  const router = useRouter()
  const locale = useLocale()
  const t = useTranslations('notifications')
  const [items, setItems] = useState<NotificationRow[]>(initialItems)
  const [isPending, startTransition] = useTransition()

  const unreadTotal = items.filter((item) => !item.read_at).length
  const groups = groupNotificationsByDay(items)

  const now = new Date()
  const todayKey = now.toISOString().slice(0, 10)
  const yesterdayKey = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10)

  function handleMarkAllRead() {
    if (unreadTotal === 0) return

    const nowIso = new Date().toISOString()
    setItems((prev) => prev.map((item) => (item.read_at ? item : { ...item, read_at: nowIso })))
    window.dispatchEvent(new CustomEvent(NOTIFICATIONS_READ_EVENT, { detail: { all: true } }))

    startTransition(async () => {
      const res = await markNotificationsReadAction('all')
      if (!res.ok) {
        toast.error(res.error)
        router.refresh()
        return
      }
      toast.success(t('markedAllRead'))
    })
  }

  function handleOpenItem(item: NotificationRow) {
    if (!item.read_at) {
      const nowIso = new Date().toISOString()
      setItems((prev) =>
        prev.map((row) => (row.id === item.id ? { ...row, read_at: nowIso } : row)),
      )
      window.dispatchEvent(new CustomEvent(NOTIFICATIONS_READ_EVENT, { detail: { delta: 1 } }))

      startTransition(async () => {
        await markNotificationsReadAction([item.id])
      })
    }

    if (item.link) {
      router.push(item.link)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-start">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {t('title')}
          </h1>
          <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
        </div>

        {unreadTotal > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={handleMarkAllRead}
          >
            <CheckCheck className="size-4" />
            <span>{t('markAllRead')}</span>
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-start gap-2 py-10 text-start">
            <Bell className="size-6 text-muted-foreground" />
            <p className="font-medium text-foreground">{t('empty')}</p>
            <p className="text-sm text-muted-foreground">{t('emptyHint')}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-6">
          {groups.map((group) => (
            <section key={group.dayKey} className="flex flex-col gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {getDayHeading(group.dayKey, locale, todayKey, yesterdayKey, (k) => t(k))}
              </h2>

              <div className="flex flex-col gap-2">
                {group.items.map((item) => {
                  const isUnread = !item.read_at
                  const title = formatNotificationTitle(item, (key, values) =>
                    t(key as Parameters<typeof t>[0], values),
                  )
                  const body = formatNotificationBody(item)
                  const timeText = new Intl.DateTimeFormat(locale, {
                    timeStyle: 'short',
                  }).format(new Date(item.created_at))

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleOpenItem(item)}
                      className={`flex w-full items-start justify-between gap-3 rounded-xl border px-4 py-3.5 text-start transition-colors hover:border-primary/40 ${
                        isUnread
                          ? 'border-primary/30 bg-primary/5'
                          : 'border-border bg-card'
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <span
                          aria-hidden="true"
                          className={`mt-1.5 size-2 shrink-0 rounded-full ${
                            isUnread ? 'bg-primary' : 'bg-transparent'
                          }`}
                        />
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span
                            className={`text-sm ${
                              isUnread ? 'font-semibold text-foreground' : 'font-medium text-foreground/85'
                            }`}
                          >
                            {title}
                          </span>
                          {body && (
                            <span className="line-clamp-2 text-xs text-muted-foreground">
                              {body}
                            </span>
                          )}
                          <span className="mt-1 text-[11px] text-muted-foreground">{timeText}</span>
                        </div>
                      </div>

                      {item.link && (
                        <ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground rtl:rotate-180" />
                      )}
                    </button>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
