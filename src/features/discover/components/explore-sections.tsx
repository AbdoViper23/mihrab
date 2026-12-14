import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { BooksIcon, CaretRightIcon, MapTrifoldIcon } from '@phosphor-icons/react/dist/ssr'
import type { StoryMosque } from '@/core/feed'
import { buildSeriesIcs } from '@/core/ics'
import type { SearchLessonsRow } from '@/core/lessons'
import { nextOccurrences } from '@/core/schedule'
import { BrandSymbol } from '@/components/shell/brand-mark'
import { MosqueAvatar } from '@/components/social/mosque-avatar'
import { VerifiedSeal } from '@/components/social/verified-seal'
import { AddToCalendarButton } from '@/features/calendar/add-to-calendar-button'
import { FollowButton } from '@/features/feed/components/follow-button'
import { occurrenceParts, scheduleParts, shortMosqueName } from '@/features/feed/format'

/** Two entry tiles: the map (primary, navy) and the recordings library. */
export function ExploreTiles() {
  const t = useTranslations('discover.tiles')
  return (
    <div className="grid grid-cols-2 gap-2 px-4 pb-3 pt-1">
      <Link
        href="/map"
        className="group relative flex h-[92px] flex-col justify-between overflow-hidden rounded-xl bg-[linear-gradient(150deg,var(--hero-3),var(--hero))] p-3 text-ivory focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(rgb(247_243_234/0.10)_1.2px,transparent_1.7px)] bg-[length:14px_14px]"
        />
        <BrandSymbol
          tone="ivory"
          className="absolute -top-1 end-1 size-[72px] opacity-25 transition-transform group-hover:scale-105"
        />
        <span className="relative grid size-9 place-items-center rounded-full bg-gold text-brand-navy">
          <MapTrifoldIcon weight="fill" className="size-5" />
        </span>
        <span className="relative leading-tight">
          <span className="block text-name font-semibold">{t('map')}</span>
          <span className="block text-meta text-ivory/75">{t('mapBody')}</span>
        </span>
      </Link>
      <Link
        href="/library"
        className="flex h-[92px] flex-col justify-between rounded-xl bg-fill p-3 transition-colors hover:bg-fill-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span className="grid size-9 place-items-center rounded-full bg-background">
          <BooksIcon className="size-5" />
        </span>
        <span className="leading-tight">
          <span className="block text-name font-semibold">{t('library')}</span>
          <span className="block text-meta text-ink-2">{t('libraryBody')}</span>
        </span>
      </Link>
    </div>
  )
}

/** "Suggested mosques": horizontal cards with Follow. */
export function SuggestedMosques({
  mosques,
  isAuthenticated,
}: {
  mosques: StoryMosque[]
  isAuthenticated: boolean
}) {
  const t = useTranslations('discover')
  if (mosques.length === 0) return null
  return (
    <section aria-labelledby="explore-suggested" className="pb-2">
      <div className="flex items-baseline justify-between px-4 pb-2 pt-4">
        <h2 id="explore-suggested" className="text-heading font-semibold tracking-[-0.01em]">
          {t('suggested')}
        </h2>
      </div>
      <ul className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-1">
        {mosques.map((m) => (
          <li
            key={m.id}
            className="flex w-[152px] shrink-0 flex-col items-center rounded-xl border border-line px-3 pb-3 pt-4 text-center"
          >
            <Link href={`/mosques/${m.slug}`} className="flex w-full flex-col items-center hover:opacity-80">
              <MosqueAvatar name={m.name} size={56} ring={m.fresh ? 'fresh' : 'none'} />
              <span className="mt-2 flex max-w-full items-center justify-center gap-1 text-name font-semibold">
                <span className="truncate">{shortMosqueName(m.name)}</span>
                {m.status === 'verified' && <VerifiedSeal />}
              </span>
              <span className="block h-[1.3em] max-w-full truncate text-meta text-ink-2">{m.city}</span>
            </Link>
            <FollowButton
              mosqueId={m.id}
              mosqueSlug={m.slug}
              mosqueName={m.name}
              initialFollowing={false}
              isAuthenticated={isAuthenticated}
              className="mt-3 w-full"
            />
          </li>
        ))}
      </ul>
    </section>
  )
}

/** One search result: next-occurrence day tile, title, teacher · mosque, Add to calendar. */
export function LessonResultRow({ lesson, now }: { lesson: SearchLessonsRow; now: Date }) {
  const t = useTranslations('discover')
  const tFeed = useTranslations('feed.post')
  const locale = useLocale()
  const series = {
    recurrence: lesson.recurrence,
    days_of_week: lesson.days_of_week ?? [],
    start_time: lesson.start_time,
    starts_on: lesson.starts_on,
    ends_on: lesson.ends_on,
  }
  const [next] = nextOccurrences(series, lesson.mosque_timezone, { from: now, count: 1 })
  const parts = next ? occurrenceParts(next, lesson.mosque_timezone, now, locale) : null
  const schedule = scheduleParts(series, locale)
  const ics = buildSeriesIcs({
    uid: `lesson-${lesson.series_id}@mihrab`,
    title: lesson.title,
    description: [lesson.teacher_name, lesson.mosque_name].filter(Boolean).join(' · '),
    location: [lesson.mosque_name, lesson.location_note].filter(Boolean).join(', '),
    timezone: lesson.mosque_timezone,
    recurrence: lesson.recurrence,
    days_of_week: lesson.days_of_week ?? [],
    start_time: lesson.start_time,
    duration_minutes: lesson.duration_minutes || 60,
    starts_on: lesson.starts_on,
    ends_on: lesson.ends_on,
    now,
  })

  return (
    <li className="flex min-h-[68px] items-center gap-3 py-2 ps-4 pe-1.5">
      <Link
        href={`/lessons/${lesson.series_id}`}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-[8px] hover:opacity-80"
      >
        <span className="grid h-[52px] w-14 shrink-0 place-content-center rounded-[8px] bg-fill text-center leading-[1.2]">
          <b className="text-meta font-semibold">{parts?.weekday ?? '—'}</b>
          <span className="text-[11px] text-ink-2 [html[lang=ar]_&]:text-[12px]">
            {parts?.time ?? schedule.time}
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-name font-semibold leading-[1.35]">{lesson.title}</span>
          <span className="block truncate text-meta text-ink-2">
            {[lesson.teacher_name, shortMosqueName(lesson.mosque_name)].filter(Boolean).join(' · ')}
          </span>
          <span className="block truncate text-meta text-ink-2">
            {schedule.kind === 'weekly' ? tFeed('every', schedule) : tFeed('once', schedule)}
            {lesson.distance_km != null && (
              <> · {t('results.distance', { km: lesson.distance_km.toFixed(1) })}</>
            )}
          </span>
        </span>
      </Link>
      <AddToCalendarButton ics={ics} filename={lesson.title} />
    </li>
  )
}

/** Link row to the map under the results (another obvious way to "near me"). */
export function OpenMapRow() {
  const t = useTranslations('discover.results')
  return (
    <Link
      href="/map"
      className="mx-4 mt-2 flex h-12 items-center gap-3 rounded-xl bg-fill px-3.5 text-small font-semibold hover:bg-fill-2"
    >
      <MapTrifoldIcon className="size-5" />
      <span className="flex-1">{t('openMap')}</span>
      <CaretRightIcon className="size-4 text-ink-2 rtl:-scale-x-100" />
    </Link>
  )
}
