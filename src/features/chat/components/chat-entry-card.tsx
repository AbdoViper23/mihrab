import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { CaretRightIcon, ChatsCircleIcon, LockSimpleIcon, MegaphoneSimpleIcon } from '@phosphor-icons/react/dist/ssr'
import { badgeCount } from '@/core/chat'
import { cn } from '@/lib/utils'
import { MessagePreview } from './message-preview'

export interface ChatEntryCardProps {
  href: string
  kind: 'group' | 'announcements' | 'private' | 'privateStaff'
  last: { body: string; authorName: string; mine: boolean; at: string } | null
  unread: number
}

/**
 * The way into a chat from a circle or student page: a big card at the top (not a tab), with
 * the latest message and the unread count, so the chat is impossible to miss.
 */
export function ChatEntryCard({ href, kind, last, unread }: ChatEntryCardProps) {
  const t = useTranslations('chat')
  const badge = badgeCount(unread)
  const Icon = kind === 'announcements' ? MegaphoneSimpleIcon : kind === 'group' ? ChatsCircleIcon : LockSimpleIcon
  return (
    <Link
      href={href}
      className={cn(
        'mx-4 flex items-center gap-3 rounded-2xl border p-3.5 text-start transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        badge ? 'border-gold bg-gold/10 hover:bg-gold/15' : 'border-line bg-card hover:bg-muted/60',
      )}
    >
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-ink text-on-ink">
        <Icon aria-hidden="true" weight="fill" className="size-6 rtl:-scale-x-100" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-name font-semibold text-ink">{t(`entry.${kind}`)}</span>
        </span>
        <span className="mt-0.5 flex items-center gap-2 text-small text-ink-2">
          {last ? (
            <MessagePreview sender={last.mine ? t('inbox.you') : last.authorName} body={last.body} max={70} className="flex-1" />
          ) : (
            <span className="min-w-0 flex-1 truncate">{t('entry.empty')}</span>
          )}
          {badge && (
            <span className="inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-gold px-2 text-[12px] font-bold tabular-nums text-brand-navy">
              {t('entry.newCount', { count: unread })}
            </span>
          )}
        </span>
      </span>
      <CaretRightIcon aria-hidden="true" className="size-5 shrink-0 text-ink-2 rtl:-scale-x-100" />
    </Link>
  )
}
