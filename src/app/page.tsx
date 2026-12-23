import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { BookmarkSimpleIcon, DatabaseIcon, MapTrifoldIcon } from '@phosphor-icons/react/dist/ssr'
import { getSessionUser, isSupabaseConfigured } from '@/lib/supabase/server'
import { BrandSymbol } from '@/components/shell/brand-mark'
import { PageHeader, headerIconButton } from '@/components/shell/page-header'
import { EmptyState } from '@/components/social/empty-state'
import { discoverRedirectTarget } from '@/features/feed/redirect'
import { loadFollowedIds } from '@/features/feed/data'
import { FeedTabs, type FeedTab } from '@/features/feed/components/feed-tabs'
import { StoriesRowSkeleton } from '@/features/feed/components/stories-row'
import {
  FeedSkeleton,
  HomeFeed,
  HomeRail,
  HomeStories,
} from '@/features/feed/components/home-sections'

type HomeSearchParams = Record<string, string | string[] | undefined>

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<HomeSearchParams>
}) {
  const params = await searchParams
  // Old discover links (`/?topic=tafsir&day=4`) now live on /explore. Before any try/catch:
  // redirect() throws.
  const target = discoverRedirectTarget(params)
  if (target) redirect(target)

  const [t, tCommon, user] = await Promise.all([
    getTranslations('feed'),
    getTranslations('common'),
    getSessionUser(),
  ])
  const userId = user?.id ?? null
  const rawTab = Array.isArray(params.feed) ? params.feed[0] : params.feed
  // Default tab: Following only for someone who follows at least one mosque; a new account
  // would otherwise open the app on an empty screen. (loadFollowedIds is request-cached, so
  // HomeFeed reuses this query.)
  let followsAny = false
  if (userId && rawTab !== 'following' && rawTab !== 'foryou') {
    followsAny = await loadFollowedIds(userId)
      .then((ids) => ids.length > 0)
      .catch(() => false)
  }
  const tab: FeedTab =
    rawTab === 'following' || rawTab === 'foryou' ? rawTab : followsAny ? 'following' : 'foryou'

  const header = (
    <PageHeader
      hideOnDesktop
      start={
        <Link href="/" className="me-auto flex items-center gap-2" aria-label={tCommon('appName')}>
          <BrandSymbol className="size-7" />
          <span className="text-[21px] font-semibold tracking-[-0.02em] [html[lang=ar]_&]:text-[22px] [html[lang=ar]_&]:tracking-normal">
            {tCommon('appName')}
          </span>
        </Link>
      }
      end={
        <>
          <Link
            href="/map"
            aria-label={t('topbar.mapLabel')}
            className="me-1 inline-flex h-8 items-center gap-1.5 rounded-full bg-fill ps-2.5 pe-3 text-small font-semibold transition-colors hover:bg-fill-2"
          >
            <MapTrifoldIcon className="size-5" />
            {t('topbar.map')}
          </Link>
          <Link
            href={userId ? '/me#saved' : `/login?next=${encodeURIComponent('/me#saved')}`}
            aria-label={t('topbar.saved')}
            className={headerIconButton}
          >
            <BookmarkSimpleIcon />
          </Link>
        </>
      }
    />
  )

  if (!isSupabaseConfigured()) {
    return (
      <>
        {header}
        <EmptyState icon={DatabaseIcon} title={tCommon('error.title')} />
      </>
    )
  }

  return (
    <>
      {header}
      <div className="mx-auto flex w-full max-w-[1074px] justify-center gap-16 md:px-8 md:pt-6">
        <div className="w-full min-w-0 max-w-[630px]">
          <Suspense fallback={<StoriesRowSkeleton />}>
            <HomeStories userId={userId} />
          </Suspense>
          <FeedTabs active={tab} />
          <Suspense key={tab} fallback={<FeedSkeleton />}>
            <HomeFeed userId={userId} tab={tab} />
          </Suspense>
        </div>
        <aside className="sticky top-6 hidden h-fit w-[320px] shrink-0 pt-2 xl:block">
          <Suspense fallback={null}>
            <HomeRail userId={userId} />
          </Suspense>
        </aside>
      </div>
    </>
  )
}
