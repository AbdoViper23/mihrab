import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { LockSimpleIcon, MegaphoneSimpleIcon } from '@phosphor-icons/react/dist/ssr'
import { badgeCount } from '@/core/chat'
import type { ChatConversation } from '@/core/chat-inbox'
import { CircleAvatar } from '@/features/circles/components/circle-ui'
import { cn } from '@/lib/utils'
import { ChatTime } from './chat-time'
import { MessagePreview } from './message-preview'

/**
 * Inbox row: avatar, name + time, a one-line preview with who wrote it, and an unread pill.
 * Unread rows are bold, like every messaging app.
 */
export function ConversationRow({ conversation: c }: { conversation: ChatConversation }) {
  const t = useTranslations('chat.inbox')
  const badge = badgeCount(c.unread)
  const unread = Boolean(badge)
  return (
    <li>
      <Link
        href={c.href}
        aria-label={`${t('open', { name: c.title })}${unread ? `, ${t('unread', { count: c.unread })}` : ''}`}
        className="flex min-h-[72px] items-center gap-3 px-4 py-2.5 transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <span className="relative shrink-0">
          <CircleAvatar name={c.title} size={52} ring={c.kind === 'student' ? 'fresh' : 'none'} />
          {c.kind === 'student' && (
            <span className="absolute -bottom-0.5 -end-0.5 grid size-5 place-items-center rounded-full bg-background text-ink-2 ring-2 ring-background">
              <LockSimpleIcon aria-hidden="true" weight="fill" className="size-3" />
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1 text-start">
          <span className="flex items-baseline gap-2">
            <span className={cn('min-w-0 flex-1 truncate text-name text-ink', unread ? 'font-bold' : 'font-semibold')}>
              <bdi>{c.title}</bdi>
            </span>
            {c.last && (
              <ChatTime
                iso={c.last.at}
                className={cn('shrink-0 text-meta tabular-nums', unread ? 'font-semibold text-ink' : 'text-ink-2')}
              />
            )}
          </span>
          <span className="mt-0.5 flex items-center gap-2">
            <span className={cn('flex min-w-0 flex-1 items-baseline gap-1 text-small', unread ? 'font-medium text-ink' : 'text-ink-2')}>
              {c.announcements && (
                <MegaphoneSimpleIcon aria-label={t('announcements')} role="img" className="size-4 shrink-0 self-center rtl:-scale-x-100" />
              )}
              {c.last ? (
                <MessagePreview sender={c.last.mine ? t('you') : c.last.authorName} body={c.last.body} />
              ) : (
                <span className="truncate italic">{c.announcements ? t('noAnnouncements') : t('noMessages')}</span>
              )}
            </span>
            {badge && (
              <span className="inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-gold px-1.5 text-[12px] font-bold tabular-nums text-brand-navy">
                {badge}
              </span>
            )}
          </span>
          {c.context && <span className="mt-0.5 block truncate text-meta text-ink-2"><bdi>{c.context}</bdi></span>}
        </span>
      </Link>
    </li>
  )
}
