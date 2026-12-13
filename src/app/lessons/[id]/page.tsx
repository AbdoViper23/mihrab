import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getLocale, getTranslations } from 'next-intl/server'
import { BookOpen, Calendar, Clock, MapPin, Navigation, User } from 'lucide-react'
import { createClient, isSupabaseConfigured, getSessionUser } from '@/lib/supabase/server'
import { absoluteUrl } from '@/lib/site-url'
import { getLessonFilePublicUrl, getSeries, getSeriesSummary, type ResourceRow } from '@/core/lessons'
import { isFollowingMosque } from '@/core/mosques'
import { formatOccurrence, nextOccurrences } from '@/core/schedule'
import { FollowMosqueButton } from '@/features/mosques/components/follow-mosque-button'
import { NextOccurrencesList } from '@/features/lessons/components/occurrence-display'
import { ResourceItem } from '@/features/lessons/components/resource-item'
import { WhatsAppShareButton } from '@/features/share/whatsapp-button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

interface LessonPageProps {
  params: Promise<{ id: string }>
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

export default async function LessonPage({ params }: LessonPageProps) {
  const { id } = await params
  const locale = await getLocale()
  const t = await getTranslations('lessons')

  if (!isSupabaseConfigured()) {
    return (
      <section className="mx-auto flex w-full max-w-3xl flex-col gap-4 py-8">
        <Card>
          <CardHeader className="text-start">
            <CardTitle>{t('notConfigured.title')}</CardTitle>
            <CardDescription>{t('notConfigured.description')}</CardDescription>
          </CardHeader>
        </Card>
      </section>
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

  const scheduleInput = {
    recurrence: series.recurrence,
    days_of_week: series.days_of_week,
    start_time: series.start_time,
    starts_on: series.starts_on,
    ends_on: series.ends_on,
  }

  const now = new Date()
  const upcomingDates = nextOccurrences(scheduleInput, mosque.timezone, { from: now, count: 3 })
  const firstOccurrenceText = upcomingDates[0]
    ? formatOccurrence(upcomingDates[0], mosque.timezone, mosque.timezone, { now, locale })
    : null

  const shareUrl = absoluteUrl(`/lessons/${series.id}`)
  const shareBase = t('share.lessonMessage', { title: series.title, mosque: mosque.name })
  const shareText = firstOccurrenceText ? `${shareBase} · ${firstOccurrenceText}` : shareBase

  function resolveUrl(resource: ResourceRow): string | null {
    if (resource.storage_path) {
      return getLessonFilePublicUrl(supabase, resource.storage_path)
    }
    return resource.url
  }

  return (
    <article className="mx-auto flex w-full max-w-4xl flex-col gap-6 py-4">
      {/* Header */}
      <Card>
        <CardHeader className="gap-4 text-start">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="default">{t(`topics.${series.topic}`)}</Badge>
            <Badge variant="secondary">{t(`audiences.${series.audience}`)}</Badge>
            <Badge variant="outline">{t(`levels.${series.level}`)}</Badge>
            <Badge variant="outline">{t(`recurrence.${series.recurrence}`)}</Badge>
          </div>

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {series.title}
              </h1>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
                {series.teacher_name && (
                  <span className="inline-flex items-center gap-1.5">
                    <User className="size-4 text-primary" />
                    <span>{t('teacherBy', { teacher: series.teacher_name })}</span>
                  </span>
                )}
                <Link
                  href={`/mosques/${mosque.slug}`}
                  className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
                >
                  <MapPin className="size-4" />
                  <span>{mosque.name}</span>
                </Link>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="size-4 text-primary/80" />
                  <span>{t('duration', { minutes: series.duration_minutes })}</span>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <FollowMosqueButton
                mosqueId={mosque.id}
                mosqueSlug={mosque.slug}
                initialFollowing={following}
                isAuthenticated={Boolean(currentUser)}
                size="sm"
              />
              <WhatsAppShareButton
                text={shareText}
                url={shareUrl}
                label={t('share.button')}
                size="sm"
              />
            </div>
          </div>

          {series.description && (
            <p className="text-sm leading-relaxed text-foreground/90">{series.description}</p>
          )}

          {series.location_note && (
            <div className="flex items-start gap-2 rounded-lg bg-secondary/60 px-3.5 py-2.5 text-sm text-foreground">
              <Navigation className="mt-0.5 size-4 shrink-0 text-primary" />
              <div className="flex flex-col gap-0.5 text-start">
                <span className="text-xs font-medium text-muted-foreground">
                  {t('locationNote')}
                </span>
                <span>{series.location_note}</span>
              </div>
            </div>
          )}
        </CardHeader>
      </Card>

      {/* Next 3 occurrences in viewer timezone */}
      <section className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
          <Calendar className="size-5 text-primary" />
          <span>{t('nextOccurrences.title')}</span>
        </h2>

        <Card>
          <CardContent className="pt-6">
            <NextOccurrencesList
              series={scheduleInput}
              mosqueTimezone={mosque.timezone}
              count={3}
              initialIsoDates={upcomingDates.map((d) => d.toISOString())}
            />
          </CardContent>
        </Card>
      </section>

      {/* Series-level unattached resources */}
      {unattachedResources.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
            <BookOpen className="size-5 text-primary" />
            <span>{t('sessions.seriesResources')}</span>
          </h2>
          <div className="flex flex-col gap-2.5">
            {unattachedResources.map((resource) => (
              <ResourceItem
                key={resource.id}
                resource={resource}
                resolvedUrl={resolveUrl(resource)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Sessions & recordings (newest first) */}
      <section className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
          <BookOpen className="size-5 text-primary" />
          <span>{t('sessions.title')}</span>
        </h2>

        {sessions.length === 0 ? (
          <Card>
            <CardContent className="py-6 text-sm text-muted-foreground">
              {t('sessions.empty')}
            </CardContent>
          </Card>
        ) : (
          <div className="flex flex-col gap-4">
            {sessions.map((session) => {
              const formattedDate = new Intl.DateTimeFormat(locale, {
                dateStyle: 'medium',
                timeZone: 'UTC',
              }).format(new Date(`${session.session_date}T00:00:00Z`))

              return (
                <Card key={session.id}>
                  <CardHeader className="pb-3 text-start">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <CardTitle className="text-base">
                        {session.title ?? formattedDate}
                      </CardTitle>
                      <span className="text-xs text-muted-foreground">{formattedDate}</span>
                    </div>
                    {session.summary && (
                      <CardDescription className="whitespace-pre-line">
                        {session.summary}
                      </CardDescription>
                    )}
                  </CardHeader>

                  {session.resources.length > 0 && (
                    <CardContent className="flex flex-col gap-3">
                      {session.resources.map((resource) => (
                        <ResourceItem
                          key={resource.id}
                          resource={resource}
                          resolvedUrl={resolveUrl(resource)}
                        />
                      ))}
                    </CardContent>
                  )}
                </Card>
              )
            })}
          </div>
        )}
      </section>
    </article>
  )
}
