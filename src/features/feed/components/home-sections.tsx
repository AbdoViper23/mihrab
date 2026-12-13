import Link from 'next/link'
import { getLocale, getTranslations } from 'next-intl/server'
import {
  CompassIcon,
  MapTrifoldIcon,
  NewspaperIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react/dist/ssr'
import { getFeed, type FeedItem, type StoryMosque } from '@/core/feed'
import { createClient } from '@/lib/supabase/server'
import { EmptyState } from '@/components/social/empty-state'
import { MosqueAvatar } from '@/components/social/mosque-avatar'
import { VerifiedSeal } from '@/components/social/verified-seal'
import { loadFollowedMosques, loadPopularMosques, loadSuggestedMosques, loadThisWeek } from '../data'
import { occurrenceParts, shortMosqueName } from '../format'
import { ErrorToast } from './error-toast'
import { FeedPost } from './feed-post'
import { FollowButton } from './follow-button'
import type { FeedTab } from './feed-tabs'
import { GuestCard } from './guest-card'
import { StoriesRow } from './stories-row'

const FEED_LIMIT = 30

const primaryLink =
  'inline-flex h-[34px] items-center gap-1.5 rounded-[8px] bg-ink px-4 text-small font-semibold text-white hover:bg-ink/90'
const secondaryLink =
  'inline-flex h-[34px] items-center gap-1.5 rounded-[8px] bg-fill px-4 text-small font-semibold text-ink hover:bg-[#e3e3e3]'

/** Followed mosques; guests and users who follow nobody see the most-followed mosques. */
export async function HomeStories({ userId }: { userId: string | null }) {
  let mosques: StoryMosque[] = []
  try {
    const followed = userId ? await loadFollowedMosques(userId) : []
    mosques = followed.length > 0 ? followed.slice(0, 20) : await loadPopularMosques()
  } catch {
    mosques = []
  }
  return <StoriesRow mosques={mosques} />
}

/** The posts of one tab, with its designed empty and error states. */
export async function HomeFeed({ userId, tab }: { userId: string | null; tab: FeedTab }) {
  const t = await getTranslations('feed')

  if (tab === 'following' && !userId) {
    return <GuestCard next="/?feed=following" />
  }

  let items: FeedItem[] = []
  let followedIds = new Set<string>()
  let followsAny = false
  try {
    const db = await createClient()
    if (tab === 'following' && userId) {
      const followed = await loadFollowedMosques(userId)
      followsAny = followed.length > 0
      followedIds = new Set(followed.map((m) => m.id))
      items = followsAny ? await getFeed(db, { mosqueIds: [...followedIds], limit: FEED_LIMIT }) : []
    } else {
      const [feed, followed] = await Promise.all([
        getFeed(db, { mosqueIds: null, limit: FEED_LIMIT }),
        userId ? loadFollowedMosques(userId) : Promise.resolve([] as StoryMosque[]),
      ])
      items = feed
      followedIds = new Set(followed.map((m) => m.id))
    }
  } catch {
    return (
      <>
        <ErrorToast message={t('errors.loadFailed')} />
        <EmptyState icon={WarningCircleIcon} title={t('errors.loadFailed')} />
      </>
    )
  }

  if (items.length === 0) {
    if (tab === 'following') {
      return (
        <EmptyState
          icon={followsAny ? NewspaperIcon : CompassIcon}
          title={followsAny ? t('empty.followingQuietTitle') : t('empty.followingTitle')}
          body={followsAny ? t('empty.followingQuietBody') : t('empty.followingBody')}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {followsAny ? (
                <Link href="/?feed=foryou" className={primaryLink}>
                  {t('empty.seeForYou')}
                </Link>
              ) : (
                <Link href="/explore" className={primaryLink}>
                  <CompassIcon className="size-[18px]" />
                  {t('empty.explore')}
                </Link>
              )}
              <Link href="/map" className={secondaryLink}>
                <MapTrifoldIcon className="size-[18px]" />
                {t('empty.map')}
              </Link>
            </div>
          }
        />
      )
    }
    return (
      <EmptyState
        icon={NewspaperIcon}
        title={t('empty.forYouTitle')}
        body={t('empty.forYouBody')}
        action={
          <Link href="/map" className={secondaryLink}>
            <MapTrifoldIcon className="size-[18px]" />
            {t('empty.map')}
          </Link>
        }
      />
    )
  }

  const now = new Date()
  const firstRecording = items.findIndex((i) => i.kind === 'recording')
  return (
    <div>
      {!userId && <GuestCard compact next="/?feed=following" />}
      {items.map((item, index) => (
        <FeedPost
          key={`${item.kind}:${item.id}`}
          item={item}
          now={now}
          isAuthenticated={Boolean(userId)}
          // Guests: only on lesson posts (Follow sends them to sign in) to keep the feed calm.
          showFollow={
            tab === 'foryou' &&
            !followedIds.has(item.mosque.id) &&
            (Boolean(userId) || item.kind === 'lesson')
          }
          priority={index === firstRecording && index < 3}
        />
      ))}
    </div>
  )
}

/** Desktop (xl) right rail: lessons this week and suggested mosques. */
export async function HomeRail({ userId }: { userId: string | null }) {
  const t = await getTranslations('feed.rail')
  const locale = await getLocale()
  const [week, suggested] = await Promise.all([
    loadThisWeek(5).catch(() => null),
    loadSuggestedMosques(userId, 5).catch(() => []),
  ])
  const now = new Date()

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="rail-week">
        <div className="mb-1 flex items-baseline justify-between">
          <h2 id="rail-week" className="text-name font-semibold text-ink-2">
            {t('thisWeek')}
          </h2>
          <Link href="/explore" className="text-meta font-semibold hover:opacity-70">
            {t('seeAll')}
          </Link>
        </div>
        {week && week.length > 0 ? (
          <ul className="flex flex-col">
            {week.map(({ lesson, next }) => {
              const parts = occurrenceParts(next, lesson.mosque_timezone, now, locale)
              return (
                <li key={lesson.series_id}>
                  <Link
                    href={`/lessons/${lesson.series_id}`}
                    className="-mx-2 flex items-center gap-3 rounded-[8px] px-2 py-1.5 hover:bg-muted"
                  >
                    <span className="grid h-11 w-12 shrink-0 place-content-center rounded-[8px] bg-fill text-center leading-[1.2]">
                      <b className="text-meta font-semibold">{parts.weekday}</b>
                      <span className="text-[11px] text-ink-2">{parts.time}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-name font-semibold">{lesson.title}</span>
                      <span className="block truncate text-meta text-ink-2">
                        {[lesson.teacher_name, shortMosqueName(lesson.mosque_name)].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="py-2 text-small text-ink-2">{t('noLessons')}</p>
        )}
        <Link
          href="/explore?near=1"
          className="mt-2 inline-flex h-[34px] w-full items-center justify-center gap-1.5 rounded-[8px] bg-fill text-small font-semibold hover:bg-[#e3e3e3]"
        >
          {t('nearMe')}
        </Link>
      </section>

      {suggested.length > 0 && (
        <section aria-labelledby="rail-suggested">
          <h2 id="rail-suggested" className="mb-1 text-name font-semibold text-ink-2">
            {t('suggested')}
          </h2>
          <ul className="flex flex-col">
            {suggested.map((m) => (
              <li key={m.id} className="flex items-center gap-3 py-1.5">
                <Link href={`/mosques/${m.slug}`} aria-label={m.name} className="shrink-0">
                  <MosqueAvatar name={m.name} size={44} />
                </Link>
                <Link href={`/mosques/${m.slug}`} className="min-w-0 flex-1 hover:opacity-70">
                  <span className="flex items-center gap-1 text-name font-semibold">
                    <span className="truncate">{m.name}</span>
                    {m.status === 'verified' && <VerifiedSeal />}
                  </span>
                  {m.city && <span className="block truncate text-meta text-ink-2">{m.city}</span>}
                </Link>
                <FollowButton
                  variant="text"
                  mosqueId={m.id}
                  mosqueSlug={m.slug}
                  mosqueName={m.name}
                  initialFollowing={false}
                  isAuthenticated={Boolean(userId)}
                  className="text-small"
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      <Link
        href="/map"
        className="flex items-center gap-2 text-small font-semibold hover:opacity-70"
      >
        <MapTrifoldIcon className="size-5" />
        {t('openMap')}
      </Link>
    </div>
  )
}

/** Skeleton for the feed column (also used by the root loading state). */
export function FeedSkeleton() {
  return (
    <div aria-hidden="true">
      {Array.from({ length: 2 }).map((_, i) => (
        <div key={i} className="pb-5 pt-3">
          <div className="flex h-[52px] items-center gap-2.5 px-4">
            <span className="size-8 animate-pulse rounded-full bg-muted" />
            <span className="flex flex-col gap-1.5">
              <span className="h-3 w-36 animate-pulse rounded-full bg-muted" />
              <span className="h-2.5 w-20 animate-pulse rounded-full bg-muted" />
            </span>
          </div>
          <div className="aspect-video w-full animate-pulse bg-muted md:rounded-xl" />
          <div className="flex flex-col gap-2 px-4 pt-4">
            <span className="h-3 w-4/5 animate-pulse rounded-full bg-muted" />
            <span className="h-3 w-1/2 animate-pulse rounded-full bg-muted" />
          </div>
        </div>
      ))}
    </div>
  )
}
