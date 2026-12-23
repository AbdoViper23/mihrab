import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import {
  CalendarBlankIcon,
  ClockIcon,
  MegaphoneSimpleIcon,
  PlayCircleIcon,
  UserIcon,
} from '@phosphor-icons/react/dist/ssr'
import type { FeedItem } from '@/core/feed'
import { buildEventIcs, buildSeriesIcs } from '@/core/ics'
import { nextOccurrences } from '@/core/schedule'
import { MosqueAvatar } from '@/components/social/mosque-avatar'
import { VerifiedSeal } from '@/components/social/verified-seal'
import { MediaThumb } from '@/components/social/media-thumb'
import { SaveButton } from '@/features/saved/save-button'
import { ShareButton } from '@/features/share/share-button'
import { AddToCalendarButton } from '@/features/calendar/add-to-calendar-button'
import type { SavedItem } from '@/features/saved/saved-store'
import { compactAgo, occurrenceParts, scheduleParts, shortMosqueName } from '../format'
import { EventWhen } from './event-when'
import { FollowButton } from './follow-button'

export interface FeedPostProps {
  item: FeedItem
  now: Date
  /** Show the "· Follow" link in the header (For you, mosque not followed yet). */
  showFollow: boolean
  isAuthenticated: boolean
  /** First recording on the page: load its thumbnail eagerly (LCP). */
  priority?: boolean
}

const iconButton =
  'grid size-11 place-items-center rounded-full text-ink transition-colors hover:bg-black/5 active:opacity-70'

/** One post of the home feed (concept-final `.post`), in its kind's layout. */
export function FeedPost({ item, now, showFollow, isAuthenticated, priority }: FeedPostProps) {
  const t = useTranslations('feed')
  const tTopics = useTranslations('discover.topics')
  const locale = useLocale()

  const mosqueHref = `/mosques/${item.mosque.slug}`
  const verified = item.mosque.status === 'verified'
  const saved: SavedItem = {
    key: `${item.kind}:${item.id}`,
    kind: item.kind,
    title: item.title,
    href: item.href,
    thumb: item.kind === 'recording' ? (item.mediaUrl ?? null) : null,
    mosqueName: item.mosque.name,
    savedAt: item.createdAt,
  }
  const topic = item.topic ? safeTopic(tTopics, item.topic) : null
  const kindLabel =
    item.kind === 'lesson' && item.series?.recurrence === 'once' ? t('kinds.lessonOnce') : t(`kinds.${item.kind}`)

  const header = (
    <div className="flex h-[52px] items-center gap-2.5 ps-4 pe-1">
      <Link href={mosqueHref} aria-label={item.mosque.name} className="relative shrink-0 rounded-full">
        <MosqueAvatar name={item.mosque.name} size={32} />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col items-start">
        <div className="flex max-w-full items-center gap-1 text-name leading-[1.3]">
          <Link href={mosqueHref} className="truncate font-semibold hover:opacity-70">
            {item.mosque.name}
          </Link>
          {verified && <VerifiedSeal />}
          <span className="shrink-0 whitespace-nowrap text-ink-2">
            · <time dateTime={item.createdAt}>{compactAgo(item.createdAt, now, locale)}</time>
          </span>
          {showFollow && (
            <>
              <span aria-hidden="true" className="shrink-0 text-ink-2">
                ·
              </span>
              <FollowButton
                variant="text"
                mosqueId={item.mosque.id}
                mosqueSlug={item.mosque.slug}
                mosqueName={item.mosque.name}
                initialFollowing={false}
                isAuthenticated={isAuthenticated}
              />
            </>
          )}
        </div>
        <p className="text-meta leading-[1.3] text-ink-2">{kindLabel}</p>
      </div>
    </div>
  )

  const shareAndSave = (
    <div className="flex h-[46px] items-center px-1.5">
      <ShareButton title={item.title} url={item.href} text={`${item.title} · ${item.mosque.name}`} />
      <SaveButton item={saved} className="ms-auto" />
    </div>
  )

  if (item.kind === 'recording') {
    return (
      <article className="pb-5 pt-3">
        {header}
        <Link
          href={item.href}
          aria-label={t('post.watchLabel', { title: item.title })}
          className="block md:overflow-hidden md:rounded-xl"
        >
          <MediaThumb url={item.mediaUrl ?? null} alt="" play priority={priority} />
        </Link>
        <div className="flex h-[46px] items-center px-1.5">
          <Link href={item.href} aria-label={t('post.watch')} className={iconButton}>
            <PlayCircleIcon className="size-6" />
          </Link>
          <ShareButton title={item.title} url={item.href} text={`${item.title} · ${item.mosque.name}`} />
          <SaveButton item={saved} className="ms-auto" />
        </div>
        <div className="grid gap-0.5 px-4">
          <p>
            <Link href={mosqueHref} className="font-semibold hover:opacity-70">
              {shortMosqueName(item.mosque.name)}
            </Link>{' '}
            <Link href={item.href} className="break-words hover:opacity-70">
              <bdi>{item.title}</bdi>
            </Link>
          </p>
          {item.body && (
            <p className="break-words">
              <bdi>{item.body}</bdi>
            </p>
          )}
          {(item.teacher || topic) && (
            <p className="mt-1 text-meta text-ink-2">{[item.teacher, topic].filter(Boolean).join(' · ')}</p>
          )}
        </div>
      </article>
    )
  }

  if (item.kind === 'event') {
    const titleNode = (
      <h3 className="break-words text-heading font-semibold leading-[1.35] tracking-[-0.01em] [html[lang=ar]_&]:leading-[1.55] [html[lang=ar]_&]:tracking-normal">
        <bdi>{item.title}</bdi>
      </h3>
    )
    const ics = item.startsAt
      ? buildEventIcs({
          uid: `event-${item.id}@mihrab`,
          title: item.title,
          description: item.body ?? undefined,
          location: item.mosque.name,
          startsAt: item.startsAt,
          endsAt: item.endsAt ?? null,
          now,
        })
      : null
    return (
      <article className="pb-2 pt-3">
        {header}
        <div className="grid gap-2 px-4">
          {item.startsAt ? <EventWhen startsAt={item.startsAt} timeZone={item.mosque.timezone} title={titleNode} /> : titleNode}
          {item.body && <p dir="auto" className="line-clamp-4 whitespace-pre-line break-words">{item.body}</p>}
          {ics && (
            <AddToCalendarButton
              variant="button"
              ics={ics}
              filename={item.title}
              className="mt-1 h-[34px] w-full"
            />
          )}
        </div>
        {shareAndSave}
      </article>
    )
  }

  if (item.kind === 'lesson' && item.series) {
    const s = item.series
    const parts = scheduleParts(s, locale)
    const schedule = parts.kind === 'weekly' ? t('post.every', parts) : t('post.once', parts)
    const [next] = nextOccurrences(s, s.timezone, { from: now, count: 1 })
    const nextParts = next ? occurrenceParts(next, s.timezone, now, locale) : null
    const ics = buildSeriesIcs({
      uid: `lesson-${item.id}@mihrab`,
      title: item.title,
      description: [item.teacher, item.mosque.name].filter(Boolean).join(' · '),
      location: item.mosque.name,
      timezone: s.timezone,
      recurrence: s.recurrence,
      days_of_week: s.days_of_week,
      start_time: s.start_time,
      duration_minutes: s.duration_minutes ?? 60,
      starts_on: s.starts_on,
      ends_on: s.ends_on,
      now,
    })
    return (
      <article className="pb-2 pt-3">
        {header}
        <div className="grid gap-2 px-4">
          {topic && <Pill>{topic}</Pill>}
          <h3 className="break-words text-heading font-semibold leading-[1.35] tracking-[-0.01em] [html[lang=ar]_&]:leading-[1.55] [html[lang=ar]_&]:tracking-normal">
            <Link href={item.href} className="hover:opacity-70">
              <bdi>{item.title}</bdi>
            </Link>
          </h3>
          <dl className="grid gap-1 text-small">
            {item.teacher && (
              <Fact icon={<UserIcon className="size-[18px]" />} label={t('post.teacher')}>
                {item.teacher}
              </Fact>
            )}
            <Fact icon={<ClockIcon className="size-[18px]" />} label={t('post.schedule')}>
              {schedule}
            </Fact>
            {nextParts && (
              <Fact icon={<CalendarBlankIcon className="size-[18px]" />}>
                <span className="text-ink-2">{t('post.next')}:</span> {t('post.nextValue', nextParts)}
              </Fact>
            )}
          </dl>
          <AddToCalendarButton variant="button" ics={ics} filename={item.title} className="mt-1 h-[34px] w-full" />
        </div>
        {shareAndSave}
      </article>
    )
  }

  // Announcement (and a lesson without schedule data, which can't happen from getFeed).
  return (
    <article className="pb-2 pt-3">
      {header}
      <div className="grid gap-2 px-4">
        <Pill>
          <MegaphoneSimpleIcon className="size-3.5 rtl:-scale-x-100" />
          {t('kinds.announcement')}
        </Pill>
        <h3 className="break-words text-heading font-semibold leading-[1.35] tracking-[-0.01em] [html[lang=ar]_&]:leading-[1.55] [html[lang=ar]_&]:tracking-normal">
          <bdi>{item.title}</bdi>
        </h3>
        {item.body && <p dir="auto" className="line-clamp-6 whitespace-pre-line break-words">{item.body}</p>}
      </div>
      {shareAndSave}
    </article>
  )
}

function safeTopic(t: (key: string) => string, topic: string): string | null {
  try {
    return t(topic)
  } catch {
    return null
  }
}

function Pill({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex h-6 items-center gap-1 justify-self-start whitespace-nowrap rounded-full bg-fill px-2.5 text-meta font-medium">
      {children}
    </span>
  )
}

function Fact({ icon, label, children }: { icon: React.ReactNode; label?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <dt className="mt-px shrink-0 text-ink-2">
        {icon}
        {label && <span className="sr-only">{label}</span>}
      </dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  )
}
