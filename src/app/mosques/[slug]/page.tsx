import { cache } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getLocale, getTranslations } from 'next-intl/server'
import {
  BookOpenIcon,
  MegaphoneIcon,
  PlayIcon,
  PlugsIcon,
  UsersThreeIcon,
} from '@phosphor-icons/react/dist/ssr'
import { createClient, isSupabaseConfigured, getSessionUser } from '@/lib/supabase/server'
import { absoluteUrl } from '@/lib/site-url'
import { getMosqueBySlug, getMosqueWeek, isFollowingMosque } from '@/core/mosques'
import { searchLibrary } from '@/core/library'
import { buildEventIcs } from '@/core/ics'
import { nextOccurrences, safeTimeZone } from '@/core/schedule'
import { PageHeader } from '@/components/shell/page-header'
import { EmptyState } from '@/components/social/empty-state'
import { Button } from '@/components/ui/button'
import { ShareButton } from '@/features/share/share-button'
import { ProfileHero } from '@/features/mosques/components/profile-hero'
import { ProfileTabLink, ProfileTabs } from '@/features/mosques/components/profile-tabs'
import {
  CircleList,
  ProfilePost,
  RecordingGrid,
  SectionHeader,
  SeriesList,
  Timetable,
  type ProfilePostItem,
} from '@/features/mosques/components/profile-sections'
import { isProfileTab, slotLabels, timeAgo, weekTimetable } from '@/features/mosques/profile'

// One mosque lookup per request, shared by generateMetadata and the page.
const loadMosque = cache(async (slug: string) => getMosqueBySlug(await createClient(), slug))

/** Enough for any real mosque's archive; the count shown is what this returns. */
const RECORDINGS_LIMIT = 500

/** Lists read best at the feed's width; the recordings grid uses the full 935px. */
const listColumn = 'mx-auto w-full max-w-[630px]'

interface MosquePageProps {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ tab?: string }>
}

export async function generateMetadata({ params }: MosquePageProps): Promise<Metadata> {
  const { slug } = await params
  const t = await getTranslations('mosques')
  const url = absoluteUrl(`/mosques/${slug}`)

  if (!isSupabaseConfigured()) {
    return {
      title: slug,
      description: t('ogSubtitle'),
      openGraph: { title: slug, description: t('ogSubtitle'), url, type: 'website' },
    }
  }

  try {
    const mosque = await loadMosque(slug)
    if (!mosque) {
      return { title: slug }
    }

    const description =
      mosque.description?.trim() ||
      (mosque.city ? `${mosque.city} · ${t('ogSubtitle')}` : t('ogSubtitle'))

    return {
      title: mosque.name,
      description,
      openGraph: {
        title: mosque.name,
        description,
        url,
        type: 'website',
      },
      twitter: {
        card: 'summary_large_image',
        title: mosque.name,
        description,
      },
    }
  } catch {
    return { title: slug }
  }
}

export default async function MosquePage({ params, searchParams }: MosquePageProps) {
  const [{ slug }, { tab }, locale, t, tLessons] = await Promise.all([
    params,
    searchParams,
    getLocale(),
    getTranslations('mosques'),
    getTranslations('lessons'),
  ])

  if (!isSupabaseConfigured()) {
    return (
      <>
        <PageHeader back title={slug} />
        <EmptyState
          icon={PlugsIcon}
          title={t('notConfigured.title')}
          body={t('notConfigured.description')}
        />
      </>
    )
  }

  const supabase = await createClient()
  const [mosque, currentUser] = await Promise.all([loadMosque(slug), getSessionUser()])

  if (!mosque) {
    notFound()
  }

  // Schedule/posts/circles, recordings and the follow state are independent: fetch together.
  const [weekData, library, following] = await Promise.all([
    getMosqueWeek(supabase, mosque.id),
    searchLibrary(supabase, { mosqueId: mosque.id, limit: RECORDINGS_LIMIT }),
    currentUser ? isFollowingMosque(supabase, mosque.id, currentUser.id) : Promise.resolve(false),
  ])
  const { series, posts, circles } = weekData
  const recordings = library.filter((r) => r.kind === 'recording')

  const tz = safeTimeZone(mosque.timezone)
  const now = new Date()
  const shareUrl = absoluteUrl(`/mosques/${mosque.slug}`)
  const verified = mosque.status === 'verified'
  const postMosque = { name: mosque.name, city: mosque.city, verified }

  const week = weekTimetable(series, tz, locale, now)

  // ---- Posts: recordings, events and announcements, newest first.
  const dateParts = (iso: string) => {
    const d = new Date(iso)
    const f = (o: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat(locale, { ...o, timeZone: tz }).format(d)
    return { month: f({ month: 'short' }), day: f({ day: 'numeric' }), weekday: f({ weekday: 'long' }) }
  }

  const postItems: ProfilePostItem[] = [
    ...recordings.slice(0, 30).map(
      (r): ProfilePostItem => ({
        kind: 'recording',
        id: r.id,
        createdAt: r.created_at,
        title: r.title,
        body: r.series_title,
        href: `/lessons/${r.series_id}?r=${r.id}`,
        topicLabel: tLessons(`topics.${r.topic}`),
        teacher: r.teacher_name,
        mediaUrl: r.public_url,
      }),
    ),
    ...posts.map((p): ProfilePostItem => {
      const base = {
        id: p.id,
        createdAt: p.created_at,
        title: p.title,
        body: p.body,
        href: `/mosques/${mosque.slug}#post-${p.id}`,
      }
      if (p.kind === 'event' && p.starts_at) {
        const start = slotLabels(new Date(p.starts_at), tz, locale)
        const end = p.ends_at ? slotLabels(new Date(p.ends_at), tz, locale) : null
        return {
          ...base,
          kind: 'event',
          event: {
            ...dateParts(p.starts_at),
            when: [end ? `${start.time}–${end.time}` : start.time, mosque.city]
              .filter(Boolean)
              .join(' · '),
            ics: buildEventIcs({
              uid: `post-${p.id}@mihrab`,
              title: p.title,
              description: p.body ?? undefined,
              location: [mosque.name, mosque.address, mosque.city].filter(Boolean).join(', '),
              startsAt: p.starts_at,
              endsAt: p.ends_at,
              now,
            }),
          },
        }
      }
      return { ...base, kind: p.kind === 'event' ? 'event' : 'announcement' }
    }),
  ].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))

  // ---- Lessons: every active series with its weekly slot.
  const seriesItems = series.map((s) => {
    const [next] = nextOccurrences(s, tz, { from: now, count: 1 })
    const time = next ? slotLabels(next, tz, locale).time : s.start_time.slice(0, 5)
    const when =
      s.recurrence === 'weekly'
        ? s.days_of_week.map((d) => tLessons(`days.${d}`)).join(locale.startsWith('ar') ? '، ' : ', ')
        : next
          ? new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: tz }).format(next)
          : (s.starts_on ?? '')
    return {
      id: s.id,
      title: s.title,
      teacher: s.teacher_name,
      topicLabel: tLessons(`topics.${s.topic}`),
      schedule: [when, time, tLessons('duration', { minutes: s.duration_minutes })]
        .filter(Boolean)
        .join(' · '),
    }
  })

  const exploreAction = (
    <Button asChild variant="secondary">
      <Link href="/explore">{t('profile.explore')}</Link>
    </Button>
  )

  const postsPanel =
    week.length === 0 && postItems.length === 0 ? (
      <EmptyState
        icon={MegaphoneIcon}
        title={t('profile.empty.posts.title')}
        body={t('profile.empty.posts.body')}
        action={exploreAction}
      />
    ) : (
      <>
        {week.length > 0 && (
          <>
            <SectionHeader
              title={t('profile.thisWeek')}
              aside={<ProfileTabLink tab="lessons">{t('profile.seeAll')}</ProfileTabLink>}
            />
            <Timetable rows={week.slice(0, 3)} />
          </>
        )}
        {postItems.length > 0 && (
          <div className="border-t border-line">
            {postItems.map((item) => (
              <ProfilePost
                key={`${item.kind}:${item.id}`}
                item={item}
                mosque={postMosque}
                ago={timeAgo(item.createdAt, now, locale)}
              />
            ))}
          </div>
        )}
      </>
    )

  const lessonsPanel =
    series.length === 0 ? (
      <EmptyState
        icon={BookOpenIcon}
        title={t('profile.empty.lessons.title')}
        body={t('profile.empty.lessons.body')}
        action={exploreAction}
      />
    ) : (
      <>
        <SectionHeader
          title={t('profile.thisWeek')}
          aside={
            <span className="text-small text-ink-2">
              {t('profile.lessonCount', { count: series.length })}
            </span>
          }
        />
        {week.length > 0 ? (
          <Timetable rows={week} />
        ) : (
          <p className="px-4 pb-2 text-small text-ink-2">{t('profile.noLessonsThisWeek')}</p>
        )}
        <SectionHeader title={t('profile.allLessons')} />
        <SeriesList items={seriesItems} />
      </>
    )

  const recordingsPanel =
    recordings.length === 0 ? (
      <EmptyState
        icon={PlayIcon}
        title={t('profile.empty.recordings.title')}
        body={t('profile.empty.recordings.body')}
        action={exploreAction}
      />
    ) : (
      <RecordingGrid
        items={recordings.map((r) => ({
          id: r.id,
          title: r.title,
          url: r.public_url,
          href: `/lessons/${r.series_id}?r=${r.id}`,
        }))}
      />
    )

  const circlesPanel =
    circles.length === 0 ? (
      <EmptyState
        icon={UsersThreeIcon}
        title={t('profile.empty.circles.title')}
        body={t('profile.empty.circles.body')}
      />
    ) : (
      <CircleList circles={circles} typeLabel={(type) => t(`circleType.${type}`)} />
    )

  return (
    <>
      <PageHeader
        variant="dark"
        back
        title={mosque.name}
        end={
          <ShareButton
            title={mosque.name}
            url={shareUrl}
            text={t('share.mosqueMessage', { name: mosque.name })}
            className="text-ivory hover:bg-white/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold"
          />
        }
      />
      <article>
        <ProfileHero
          mosque={mosque}
          locale={locale}
          stats={{
            followers: mosque.follower_count,
            lessons: series.length,
            recordings: recordings.length,
          }}
          following={following}
          isAuthenticated={Boolean(currentUser)}
          shareUrl={shareUrl}
        />
        <ProfileTabs
          initialTab={isProfileTab(tab) ? tab : 'posts'}
          ariaLabel={t('profile.tabsLabel')}
          labels={{
            posts: t('profile.tabs.posts'),
            lessons: t('profile.tabs.lessons'),
            recordings: t('profile.tabs.recordings'),
            circles: t('profile.tabs.circles'),
          }}
          panels={{
            posts: <div className={listColumn}>{postsPanel}</div>,
            lessons: <div className={listColumn}>{lessonsPanel}</div>,
            recordings: recordingsPanel,
            circles: <div className={listColumn}>{circlesPanel}</div>,
          }}
        />
      </article>
    </>
  )
}
