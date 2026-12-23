import type { ReactNode } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getLocale, getTranslations } from 'next-intl/server'
import { MapPinSimpleIcon, NotebookIcon, PlugsIcon } from '@phosphor-icons/react/dist/ssr'
import { createClient, isSupabaseConfigured, getSessionUser } from '@/lib/supabase/server'
import { absoluteUrl } from '@/lib/site-url'
import { getLessonFilePublicUrl, getSeries, getSeriesSummary, type ResourceRow } from '@/core/lessons'
import { isFollowingMosque } from '@/core/mosques'
import { buildSeriesIcs } from '@/core/ics'
import { formatOccurrence, nextOccurrences, safeTimeZone } from '@/core/schedule'
import { PageHeader } from '@/components/shell/page-header'
import { EmptyState } from '@/components/social/empty-state'
import { MosqueAvatar } from '@/components/social/mosque-avatar'
import { VerifiedSeal } from '@/components/social/verified-seal'
import { AddToCalendarButton } from '@/features/calendar/add-to-calendar-button'
import { SaveButton } from '@/features/saved/save-button'
import { ShareButton } from '@/features/share/share-button'
import { FollowMosqueButton } from '@/features/mosques/components/follow-mosque-button'
import { slotLabels } from '@/features/mosques/profile'
import { NextOccurrencesList } from '@/features/lessons/components/occurrence-display'
import { LessonPlayer, type PlayableRecording } from '@/features/lessons/components/lesson-player'
import {
  ResourceList,
  SessionList,
  type ListedResource,
} from '@/features/lessons/components/session-list'

interface LessonPageProps {
  params: Promise<{ id: string }>
  searchParams: Promise<{ r?: string }>
}

export async function generateMetadata({ params }: LessonPageProps): Promise<Metadata> {
  const { id } = await params
  const url = absoluteUrl(`/lessons/${id}`)

  if (!isSupabaseConfigured()) {
    return {
      title: 'Lesson',
      openGraph: { title: 'Lesson', url, type: 'article' },
    }
  }

  try {
    // Light query: this also runs when a lesson link is prefetched.
    const series = await getSeriesSummary(await createClient(), id)
    if (!series) {
      return { title: 'Lesson' }
    }

    const mosqueName = series.mosque?.name ?? ''
    const description =
      series.description?.trim() ||
      [series.teacher_name, mosqueName, series.mosque?.city].filter(Boolean).join(' · ')

    return {
      title: series.title,
      description,
      openGraph: {
        title: [series.title, mosqueName].filter(Boolean).join(' · '),
        description,
        url,
        type: 'article',
      },
      twitter: {
        card: 'summary_large_image',
        title: [series.title, mosqueName].filter(Boolean).join(' · '),
        description,
      },
    }
  } catch {
    return { title: 'Lesson' }
  }
}

function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 px-4 pb-1 pt-5">
      <h2 className="text-heading font-semibold text-ink">{children}</h2>
      {aside && <span className="text-small text-ink-2">{aside}</span>}
    </div>
  )
}

export default async function LessonPage({ params, searchParams }: LessonPageProps) {
  const [{ id }, { r }, locale, t] = await Promise.all([
    params,
    searchParams,
    getLocale(),
    getTranslations('lessons'),
  ])

  if (!isSupabaseConfigured()) {
    return (
      <>
        <PageHeader back title={t('page.title')} />
        <EmptyState icon={PlugsIcon} title={t('notConfigured.title')} body={t('notConfigured.description')} />
      </>
    )
  }

  const supabase = await createClient()
  const [detail, currentUser] = await Promise.all([getSeries(supabase, id), getSessionUser()])

  if (!detail) {
    notFound()
  }

  const { series, mosque, sessions, unattachedResources } = detail
  const following = currentUser
    ? await isFollowingMosque(supabase, mosque.id, currentUser.id)
    : false

  const tz = safeTimeZone(mosque.timezone)
  const now = new Date()
  const scheduleInput = {
    recurrence: series.recurrence,
    days_of_week: series.days_of_week,
    start_time: series.start_time,
    starts_on: series.starts_on,
    ends_on: series.ends_on,
  }
  const upcomingDates = nextOccurrences(scheduleInput, tz, { from: now, count: 3 })
  const firstOccurrenceText = upcomingDates[0]
    ? formatOccurrence(upcomingDates[0], tz, tz, { now, locale })
    : null

  // Schedule line in the mosque's own time ("Every Thu · 19:30 · 90 min (Cairo time)").
  const time = upcomingDates[0]
    ? slotLabels(upcomingDates[0], tz, locale).time
    : series.start_time.slice(0, 5)
  const listSep = locale.startsWith('ar') ? '، ' : ', '
  const scheduleLine =
    series.recurrence === 'weekly'
      ? t('page.weeklyOn', {
          days: series.days_of_week.map((d) => t(`days.${d}`)).join(listSep),
          time,
        })
      : t('page.onceOn', {
          date: upcomingDates[0]
            ? new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: tz }).format(upcomingDates[0])
            : (series.starts_on ?? ''),
          time,
        })
  const tzCity = tz.split('/').pop()?.replace(/_/g, ' ') ?? tz

  const resolve = (resource: ResourceRow): ListedResource => ({
    ...resource,
    resolvedUrl: resource.storage_path
      ? getLessonFilePublicUrl(supabase, resource.storage_path)
      : resource.url,
  })

  const listedSessions = sessions.map((session) => ({
    id: session.id,
    dateLabel: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
      new Date(`${session.session_date}T00:00:00Z`),
    ),
    title: session.title,
    summary: session.summary,
    resources: session.resources.map(resolve),
  }))
  const materials = unattachedResources.map(resolve)

  // The player starts with ?r= when it names one of this lesson's recordings, else the latest.
  const recordings = [...listedSessions.flatMap((s) => s.resources), ...materials]
    .filter((res) => res.kind === 'recording' && res.resolvedUrl)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
  const start = recordings.find((res) => res.id === r) ?? recordings[0] ?? null
  const initialRecording: PlayableRecording | null = start
    ? { id: start.id, title: start.title, url: start.resolvedUrl }
    : null

  const shareUrl = absoluteUrl(`/lessons/${series.id}`)
  const shareBase = t('share.lessonMessage', { title: series.title, mosque: mosque.name })
  const shareText = firstOccurrenceText ? `${shareBase} · ${firstOccurrenceText}` : shareBase

  const ics = buildSeriesIcs({
    uid: `series-${series.id}@mihrab`,
    title: series.title,
    description: [series.teacher_name, series.description].filter(Boolean).join('\n') || undefined,
    location: [mosque.name, series.location_note, mosque.address, mosque.city]
      .filter(Boolean)
      .join(', '),
    timezone: tz,
    recurrence: series.recurrence,
    days_of_week: series.days_of_week,
    start_time: series.start_time,
    duration_minutes: series.duration_minutes,
    starts_on: series.starts_on,
    ends_on: series.ends_on,
    now,
  })

  const chips = [
    t(`topics.${series.topic}`),
    series.audience !== 'everyone' ? t(`audiences.${series.audience}`) : null,
    series.level !== 'all' ? t(`levels.${series.level}`) : null,
  ].filter(Boolean)

  return (
    <>
      <PageHeader
        back
        title={t('page.title')}
        end={<ShareButton title={series.title} url={shareUrl} text={shareText} />}
      />
      <article className="mx-auto w-full max-w-[630px] md:pt-2">
        {/* Mosque row */}
        <div className="flex items-center gap-3 px-4 py-3">
          <Link href={`/mosques/${mosque.slug}`} className="flex min-w-0 flex-1 items-center gap-3">
            <MosqueAvatar name={mosque.name} size={36} />
            <span className="min-w-0">
              <span className="flex items-center gap-1 text-name font-semibold text-ink">
                <bdi className="truncate">{mosque.name}</bdi>
                {mosque.status === 'verified' && <VerifiedSeal />}
              </span>
              {mosque.city && <span className="block truncate text-meta text-ink-2">{mosque.city}</span>}
            </span>
          </Link>
          <FollowMosqueButton
            variant="compact"
            size="sm"
            mosqueId={mosque.id}
            mosqueSlug={mosque.slug}
            initialFollowing={following}
            isAuthenticated={Boolean(currentUser)}
          />
        </div>

        <LessonPlayer seriesId={series.id} initial={initialRecording} artist={mosque.name} />

        {/* Actions */}
        <div className="flex items-center px-[5px] pt-1">
          <AddToCalendarButton ics={ics} filename={series.title} />
          <ShareButton title={series.title} url={shareUrl} text={shareText} />
          <SaveButton
            className="ms-auto"
            item={{
              key: `lesson:${series.id}`,
              kind: 'lesson',
              title: series.title,
              href: `/lessons/${series.id}`,
              thumb: initialRecording?.url ?? null,
              mosqueName: mosque.name,
              savedAt: series.created_at,
            }}
          />
        </div>

        {/* Title block */}
        <div className="px-4">
          <p className="text-meta text-ink-2">{chips.join(' · ')}</p>
          <h1 className="mt-1 text-title font-semibold leading-tight text-ink [overflow-wrap:anywhere] rtl:leading-snug">
            <bdi>{series.title}</bdi>
          </h1>
          {series.teacher_name && (
            <p className="mt-1 text-small text-ink-2">
              <bdi>{t('teacherBy', { teacher: series.teacher_name })}</bdi>
            </p>
          )}
          {series.description && (
            <p className="mt-3 whitespace-pre-line text-body text-ink">
              <bdi>{series.description}</bdi>
            </p>
          )}
        </div>

        {/* Schedule */}
        <section className="mt-5 border-t border-line">
          <SectionTitle aside={t('duration', { minutes: series.duration_minutes })}>
            {t('page.schedule')}
          </SectionTitle>
          <div className="px-4">
            <p className="text-name font-semibold text-ink">
              {scheduleLine}{' '}
              <span className="font-normal text-ink-2">({t('page.mosqueTime', { city: `\u2068${tzCity}\u2069` })})</span>
            </p>
            {series.location_note && (
              <p className="mt-1 flex items-start gap-1.5 text-small text-ink-2">
                <MapPinSimpleIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <bdi>{series.location_note}</bdi>
              </p>
            )}
            <h3 className="mt-4 text-small font-semibold text-ink">{t('nextOccurrences.title')}</h3>
            <NextOccurrencesList
              series={scheduleInput}
              mosqueTimezone={tz}
              count={3}
              initialIsoDates={upcomingDates.map((d) => d.toISOString())}
            />
          </div>
        </section>

        {materials.length > 0 && (
          <section className="mt-5 border-t border-line">
            <SectionTitle>{t('sessions.seriesResources')}</SectionTitle>
            <div className="px-4">
              <ResourceList resources={materials} seriesId={series.id} initialId={start?.id ?? null} />
            </div>
          </section>
        )}

        <section className="mt-5 border-t border-line">
          <SectionTitle aside={sessions.length > 0 ? t('page.sessionsCount', { count: sessions.length }) : null}>
            {t('sessions.title')}
          </SectionTitle>
          {listedSessions.length === 0 ? (
            <EmptyState icon={NotebookIcon} title={t('sessions.empty')} className="py-8" />
          ) : (
            <SessionList sessions={listedSessions} seriesId={series.id} initialId={start?.id ?? null} />
          )}
        </section>
      </article>
    </>
  )
}
