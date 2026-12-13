import { Suspense } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import {
  CompassIcon,
  DatabaseIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react/dist/ssr'
import { createClient, getSessionUser, isSupabaseConfigured } from '@/lib/supabase/server'
import { searchLessons } from '@/core/discover'
import type { SearchLessonsRow } from '@/core/lessons'
import { nextOccurrences } from '@/core/schedule'
import { PageHeader } from '@/components/shell/page-header'
import { EmptyState } from '@/components/social/empty-state'
import { DiscoverFilters, ExploreSearch } from '@/features/discover/components/discover-filters'
import {
  ExploreTiles,
  LessonResultRow,
  OpenMapRow,
  SuggestedMosques,
} from '@/features/discover/components/explore-sections'
import { ResultsSkeleton, SuggestedSkeleton } from '@/features/discover/components/explore-skeletons'
import {
  buildDiscoverHref,
  hasAnyFilter,
  parseDiscoverParams,
  type DiscoverSearchParams,
  type DiscoverState,
} from '@/features/discover/params'
import { ErrorToast } from '@/features/feed/components/error-toast'
import { loadSuggestedMosques } from '@/features/feed/data'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('discover')
  return { title: t('title') }
}

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<DiscoverSearchParams>
}) {
  const params = await searchParams
  const state = parseDiscoverParams(params)
  const autoNearMe = params.near === '1'
  const [t, user] = await Promise.all([getTranslations('discover'), getSessionUser()])
  const filtered = hasAnyFilter(state)

  return (
    <>
      <PageHeader
        className="pe-4 md:px-0"
        start={
          <div className="flex min-w-0 flex-1">
            <div className="mx-auto flex w-full min-w-0 max-w-[630px] md:px-4">
              <ExploreSearch state={state} />
            </div>
          </div>
        }
      />
      <div className="mx-auto w-full max-w-[630px] pt-2 md:pt-4">
        <ExploreTiles />
        <DiscoverFilters state={state} autoNearMe={autoNearMe} />

        {!isSupabaseConfigured() ? (
          <EmptyState
            icon={DatabaseIcon}
            title={t('notConfigured.title')}
            body={t('notConfigured.description')}
          />
        ) : (
          <>
            {!filtered && (
              <Suspense fallback={<SuggestedSkeleton />}>
                <Suggested userId={user?.id ?? null} />
              </Suspense>
            )}
            <Suspense key={buildDiscoverHref(state)} fallback={<ResultsSkeleton />}>
              <Results state={state} />
            </Suspense>
          </>
        )}
      </div>
    </>
  )
}

async function Suggested({ userId }: { userId: string | null }) {
  const mosques = await loadSuggestedMosques(userId, 10).catch(() => [])
  return <SuggestedMosques mosques={mosques} isAuthenticated={Boolean(userId)} />
}

async function Results({ state }: { state: DiscoverState }) {
  const t = await getTranslations('discover')
  const hasCoords = state.lat !== null && state.lng !== null

  let lessons: SearchLessonsRow[] = []
  try {
    const db = await createClient()
    lessons = await searchLessons(db, {
      query: state.query || null,
      topic: state.topic,
      day: state.day,
      audience: state.audience,
      lat: hasCoords ? state.lat : null,
      lng: hasCoords ? state.lng : null,
      radiusKm: hasCoords ? 50 : null,
      limit: 60,
    })
  } catch {
    return (
      <>
        <ErrorToast message={t('errors.loadFailed')} />
        <EmptyState icon={WarningCircleIcon} title={t('errors.loadFailed')} />
      </>
    )
  }

  const now = new Date()
  // With a location the RPC already sorts by distance; otherwise show the soonest first.
  if (!hasCoords) lessons = sortBySoonest(lessons, now)
  const suggestion =
    'inline-flex h-[34px] items-center rounded-full bg-fill px-3.5 text-small font-medium hover:bg-[#e3e3e3]'

  return (
    <section aria-labelledby="explore-results" className="pb-4">
      <div className="flex items-baseline justify-between gap-3 px-4 pb-1 pt-5">
        <h2 id="explore-results" className="text-heading font-semibold tracking-[-0.01em]">
          {t('results.title')}
        </h2>
        <p className="text-meta text-ink-2" aria-live="polite">
          {t('results.count', { count: lessons.length })}
        </p>
      </div>
      {lessons.length === 0 ? (
        <EmptyState
          icon={CompassIcon}
          title={t('results.emptyTitle')}
          body={t('results.emptyDescription')}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link href="/explore?topic=tafsir&day=4" className={suggestion}>
                {t('results.suggestionTafsirThursday')}
              </Link>
              <Link href="/explore?topic=quran" className={suggestion}>
                {t('results.suggestionQuran')}
              </Link>
              <Link href="/explore?topic=tajweed" className={suggestion}>
                {t('results.suggestionTajweed')}
              </Link>
              <Link
                href="/explore"
                className="inline-flex h-[34px] items-center rounded-full bg-ink px-3.5 text-small font-semibold text-white hover:bg-ink/90"
              >
                {t('results.suggestionAll')}
              </Link>
            </div>
          }
        />
      ) : (
        <ul className="flex flex-col">
          {lessons.map((lesson) => (
            <LessonResultRow key={lesson.series_id} lesson={lesson} now={now} />
          ))}
        </ul>
      )}
      <OpenMapRow />
    </section>
  )
}

function sortBySoonest(rows: SearchLessonsRow[], now: Date): SearchLessonsRow[] {
  const next = (l: SearchLessonsRow) =>
    nextOccurrences(
      {
        recurrence: l.recurrence,
        days_of_week: l.days_of_week ?? [],
        start_time: l.start_time,
        starts_on: l.starts_on,
        ends_on: l.ends_on,
      },
      l.mosque_timezone,
      { from: now, count: 1 },
    )[0]?.getTime() ?? Number.POSITIVE_INFINITY
  return rows
    .map((lesson) => ({ lesson, at: next(lesson) }))
    .sort((a, b) => a.at - b.at)
    .map((entry) => entry.lesson)
}
