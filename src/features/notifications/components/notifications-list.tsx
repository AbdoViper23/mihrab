'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import {
  BellIcon,
  BookOpenIcon,
  CalendarBlankIcon,
  ChatCircleIcon,
  ChecksIcon,
  MegaphoneIcon,
  PlayIcon,
  SparkleIcon,
} from '@phosphor-icons/react'
import type { Icon } from '@phosphor-icons/react'
import { toast } from 'sonner'
import type { NotificationRow } from '@/core/notifications'
import { markNotificationsReadAction } from '@/features/notifications/actions'
import { PageHeader, headerIconButton } from '@/components/shell/page-header'
import { MosqueAvatar } from '@/components/social/mosque-avatar'
import { MediaThumb } from '@/components/social/media-thumb'
import { EmptyState } from '@/components/social/empty-state'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  EMPTY_ACTIVITY_CONTEXT,
  formatTimeAgo,
  toActivityItem,
  type ActivityContext,
  type ActivityItem,
  type ActivityKind,
} from '../activity'
import { NOTIFICATION_RECEIVED_EVENT, NOTIFICATIONS_READ_EVENT } from './notification-bell'

interface NotificationsListProps {
  initialItems: NotificationRow[]
  context?: ActivityContext
  /** The server read failed: show an error toast over the (empty) list. */
  loadFailed?: boolean
}

const KIND_ICON: Record<ActivityKind, Icon> = {
  recording: PlayIcon,
  event: CalendarBlankIcon,
  announcement: MegaphoneIcon,
  lesson: BookOpenIcon,
  progress: SparkleIcon,
  message: ChatCircleIcon,
  other: BellIcon,
}

/** Activity (concept D): New / Earlier, type-icon column, avatar, bold actor, time, unread dot. */
/*
 * Reads done in this tab. Coming back to /notifications within staleTimes.dynamic, the router
 * cache hands back the older server snapshot (the mark-read action no longer revalidates, so
 * taps don't wipe the whole cache), so re-apply these on top of it.
 */
const readHere = new Set<NotificationRow['id']>()
let allReadAt: string | null = null

function withLocalReads(rows: NotificationRow[]): NotificationRow[] {
  return rows.map((row) =>
    row.read_at || !(readHere.has(row.id) || (allReadAt && row.created_at <= allReadAt))
      ? row
      : { ...row, read_at: allReadAt ?? new Date().toISOString() },
  )
}

export function NotificationsList({
  initialItems,
  context = EMPTY_ACTIVITY_CONTEXT,
  loadFailed = false,
}: NotificationsListProps) {
  const router = useRouter()
  const locale = useLocale()
  const t = useTranslations('notifications')
  const [rows, setRows] = useState<NotificationRow[]>(() => withLocalReads(initialItems))
  // "New" = unread when the page opened plus anything that arrives live. Rows stay in their
  // group when read; only the dot and the icon weight change.
  const [newIds, setNewIds] = useState<Set<number>>(
    () => new Set(initialItems.filter((n) => !n.read_at).map((n) => n.id)),
  )
  const [isPending, startTransition] = useTransition()
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    if (loadFailed) toast.error(t('loadError'))
  }, [loadFailed, t])

  // Keep "2m ago" honest while the page stays open.
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(id)
  }, [])

  // Live rows: AppNav's realtime subscription re-broadcasts each INSERT on window.
  useEffect(() => {
    function onReceived(event: Event) {
      const row = (event as CustomEvent<NotificationRow>).detail
      if (!row || typeof row.id !== 'number') return
      setRows((prev) => (prev.some((r) => r.id === row.id) ? prev : [row, ...prev]))
      setNewIds((prev) => new Set(prev).add(row.id))
      setNow(new Date())
    }
    window.addEventListener(NOTIFICATION_RECEIVED_EVENT, onReceived)
    return () => window.removeEventListener(NOTIFICATION_RECEIVED_EVENT, onReceived)
  }, [])

  const items = useMemo(() => rows.map((row) => toActivityItem(row, context)), [rows, context])
  const fresh = items.filter((item) => newIds.has(item.id))
  const earlier = items.filter((item) => !newIds.has(item.id))
  const unreadTotal = items.filter((item) => item.unread).length

  function handleMarkAllRead() {
    if (unreadTotal === 0) return

    const nowIso = new Date().toISOString()
    allReadAt = nowIso
    setRows((prev) => prev.map((row) => (row.read_at ? row : { ...row, read_at: nowIso })))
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

  function handleOpen(item: ActivityItem) {
    if (item.unread) {
      const nowIso = new Date().toISOString()
      readHere.add(item.id)
      setRows((prev) => prev.map((row) => (row.id === item.id ? { ...row, read_at: nowIso } : row)))
      window.dispatchEvent(new CustomEvent(NOTIFICATIONS_READ_EVENT, { detail: { delta: 1 } }))

      startTransition(async () => {
        const res = await markNotificationsReadAction([item.id])
        if (!res.ok) toast.error(res.error)
      })
    }

    if (item.href) router.push(item.href)
  }

  function renderGroup(label: string, group: ActivityItem[], first: boolean) {
    if (group.length === 0) return null
    return (
      <section aria-label={label}>
        <h2
          className={cn(
            'px-4 pb-1.5 text-heading font-semibold tracking-[-0.01em] [html[lang=ar]_&]:tracking-normal text-ink',
            first ? 'pt-4' : 'pt-5',
          )}
        >
          {label}
        </h2>
        <ul>
          {group.map((item) => (
            <ActivityRow key={item.id} item={item} now={now} locale={locale} onOpen={handleOpen} />
          ))}
        </ul>
      </section>
    )
  }

  return (
    <div className="mx-auto w-full max-w-[630px]">
      <PageHeader
        title={t('activity')}
        end={
          <button
            type="button"
            onClick={handleMarkAllRead}
            disabled={unreadTotal === 0 || isPending}
            aria-label={t('markAllRead')}
            title={t('markAllRead')}
            className={cn(headerIconButton, '[&_svg]:size-6 disabled:pointer-events-none disabled:opacity-40')}
          >
            <ChecksIcon />
          </button>
        }
      />

      {items.length === 0 ? (
        <EmptyState
          icon={BellIcon}
          title={t('empty')}
          body={t('emptyHint')}
          className="py-16"
          action={
            <Button asChild variant="secondary">
              <Link href="/explore">{t('emptyAction')}</Link>
            </Button>
          }
        />
      ) : (
        <>
          {renderGroup(t('newLabel'), fresh, true)}
          {renderGroup(t('earlier'), earlier, fresh.length === 0)}
        </>
      )}
    </div>
  )
}

function ActivityRow({
  item,
  now,
  locale,
  onOpen,
}: {
  item: ActivityItem
  now: Date
  locale: string
  onOpen: (item: ActivityItem) => void
}) {
  const t = useTranslations('notifications')
  const TypeIcon = KIND_ICON[item.kind]
  const ago = formatTimeAgo(item.createdAt, now, locale)
  const text = t.rich(item.messageKey as Parameters<typeof t.rich>[0], {
    ...item.values,
    b: (chunks) => <b className="font-semibold">{chunks}</b>,
  })

  return (
    <li className="border-b border-line">
      <button
        type="button"
        onClick={() => onOpen(item)}
        className={cn(
          'relative grid w-full grid-cols-[40px_minmax(0,1fr)_auto] gap-x-3 px-4 py-3 text-start text-ink transition-colors hover:bg-black/[0.025] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
          item.unread && 'pe-6',
        )}
      >
        <span
          aria-hidden="true"
          className={cn('flex justify-end pt-1', item.unread ? 'text-ink' : 'text-ink-2')}
        >
          <TypeIcon weight={item.unread ? 'fill' : 'regular'} className="size-6" />
        </span>

        <span className="min-w-0">
          <MosqueAvatar name={item.avatarName} size={32} />
          <span className="mt-2 block text-body leading-[1.4] [overflow-wrap:anywhere] [html[lang=ar]_&]:leading-[1.6]">
            {text}
            {/* nbsp keeps the time with the last word instead of starting a line with "·" */}
            {'\u00a0'}
            <span className="whitespace-nowrap text-meta text-ink-2" suppressHydrationWarning>
              · {ago}
            </span>
          </span>
          {item.preview && (
            <span className="mt-0.5 line-clamp-2 text-small text-ink-2">
              {/* bdi: an English note inside Arabic UI keeps its own punctuation order */}
              <bdi>{item.preview}</bdi>
            </span>
          )}
        </span>

        <span>
          {item.kind === 'recording' && item.mediaUrl && (
            <MediaThumb
              url={item.mediaUrl}
              alt={t('watch')}
              aspect="1/1"
              sizes="56px"
              className="w-14 rounded-[8px] shadow-[inset_0_0_0_1px_var(--line)]"
            />
          )}
        </span>

        {item.unread && (
          <span
            role="img"
            aria-label={t('unread')}
            className="absolute end-2 top-6 size-2 rounded-full bg-ink"
          />
        )}
      </button>
    </li>
  )
}
