import { cache } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getLocale, getTranslations } from 'next-intl/server'
import {
  BadgeCheck,
  BookOpen,
  Calendar,
  ChevronRight,
  Clock,
  Globe,
  MapPin,
  Megaphone,
  MessageCircle,
  Phone,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { createClient, isSupabaseConfigured, getSessionUser } from '@/lib/supabase/server'
import { absoluteUrl } from '@/lib/site-url'
import {
  getMosqueBySlug,
  getMosqueWeek,
  isFollowingMosque,
  type MosqueRow,
} from '@/core/mosques'
import { nextOccurrences, safeTimeZone } from '@/core/schedule'
import { FollowMosqueButton } from '@/features/mosques/components/follow-mosque-button'
import { OccurrenceTime } from '@/features/lessons/components/occurrence-display'
import { WhatsAppShareButton } from '@/features/share/whatsapp-button'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

// One mosque lookup per request, shared by generateMetadata and the page.
const loadMosque = cache(async (slug: string) => getMosqueBySlug(await createClient(), slug))

interface MosquePageProps {
  params: Promise<{ slug: string }>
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

function StatusBadge({
  status,
  label,
}: {
  status: MosqueRow['status']
  label: string
}) {
  if (status === 'verified') {
    return (
      <Badge variant="solid" className="gap-1">
        <BadgeCheck className="size-3.5" />
        <span>{label}</span>
      </Badge>
    )
  }
  if (status === 'claimed') {
    return (
      <Badge variant="secondary" className="gap-1 text-primary">
        <ShieldCheck className="size-3.5" />
        <span>{label}</span>
      </Badge>
    )
  }
  return <Badge variant="outline">{label}</Badge>
}

export default async function MosquePage({ params }: MosquePageProps) {
  const { slug } = await params
  const locale = await getLocale()
  const t = await getTranslations('mosques')
  const tLessons = await getTranslations('lessons')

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
  const [mosque, currentUser] = await Promise.all([loadMosque(slug), getSessionUser()])

  if (!mosque) {
    notFound()
  }

  // Schedule/posts and the follow state don't depend on each other: fetch together.
  const [weekData, following] = await Promise.all([
    getMosqueWeek(supabase, mosque.id),
    currentUser ? isFollowingMosque(supabase, mosque.id, currentUser.id) : Promise.resolve(false),
  ])
  const { series, posts, circles } = weekData

  const mosqueTz = safeTimeZone(mosque.timezone)
  const now = new Date()
  const weekEndMs = now.getTime() + 7 * 24 * 60 * 60 * 1000

  const thisWeek = series
    .flatMap((s) => {
      const occs = nextOccurrences(
        {
          recurrence: s.recurrence,
          days_of_week: s.days_of_week,
          start_time: s.start_time,
          starts_on: s.starts_on,
          ends_on: s.ends_on,
        },
        mosqueTz,
        { from: now, count: 7 },
      )
      return occs
        .filter((d) => d.getTime() <= weekEndMs)
        .map((date) => ({ series: s, date }))
    })
    .sort((a, b) => a.date.getTime() - b.date.getTime())

  const shareUrl = absoluteUrl(`/mosques/${mosque.slug}`)
  const shareText = t('share.mosqueMessage', { name: mosque.name })

  return (
    <article className="mx-auto flex w-full max-w-4xl flex-col gap-6 py-4">
      {/* Header */}
      <Card>
        <CardHeader className="gap-4 text-start">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={mosque.status} label={t(`status.${mosque.status}`)} />
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <Users className="size-3.5" />
                  <span>{t('followers', { count: mosque.follower_count })}</span>
                </span>
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {mosque.name}
              </h1>

              {(mosque.city || mosque.address) && (
                <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span>{[mosque.address, mosque.city].filter(Boolean).join(' · ')}</span>
                </p>
              )}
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

          {mosque.description && (
            <p className="text-sm leading-relaxed text-foreground/90">{mosque.description}</p>
          )}

          {(mosque.website || mosque.whatsapp_url || mosque.phone) && (
            <div className="flex flex-wrap items-center gap-3 pt-1 text-sm">
              {mosque.website && (
                <a
                  href={mosque.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
                >
                  <Globe className="size-4" />
                  <span>{t('contact.website')}</span>
                </a>
              )}
              {mosque.whatsapp_url && (
                <a
                  href={mosque.whatsapp_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
                >
                  <MessageCircle className="size-4" />
                  <span>{t('contact.whatsapp')}</span>
                </a>
              )}
              {mosque.phone && (
                <a
                  href={`tel:${mosque.phone}`}
                  className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
                >
                  <Phone className="size-4" />
                  <span>{t('contact.phone')}</span>
                </a>
              )}
            </div>
          )}
        </CardHeader>
      </Card>

      {/* Claim banner when unclaimed */}
      {mosque.status === 'unclaimed' && (
        <Card className="border-amber-300/70 bg-accent/40">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-1 text-start">
              <CardTitle className="text-base text-accent-foreground">
                {t('claimCard.title')}
              </CardTitle>
              <CardDescription className="text-accent-foreground/80">
                {t('claimCard.description')}
              </CardDescription>
            </div>
            <Button asChild size="sm" className="shrink-0">
              <Link href={`/mosques/${mosque.slug}/claim`}>{t('claimCard.cta')}</Link>
            </Button>
          </CardHeader>
        </Card>
      )}

      {/* This week schedule */}
      <section className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
          <Calendar className="size-5 text-primary" />
          <span>{t('sections.thisWeek')}</span>
        </h2>

        {thisWeek.length === 0 ? (
          <Card>
            <CardContent className="py-6 text-sm text-muted-foreground">
              {t('sections.thisWeekEmpty')}
            </CardContent>
          </Card>
        ) : (
          <div className="flex flex-col gap-2">
            {thisWeek.map(({ series: s, date }) => (
              <Link
                key={`${s.id}-${date.toISOString()}`}
                href={`/lessons/${s.id}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3 transition-colors hover:border-primary/40"
              >
                <div className="flex min-w-0 flex-col gap-1 text-start">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-foreground">{s.title}</span>
                    <Badge variant="secondary">{tLessons(`topics.${s.topic}`)}</Badge>
                  </div>
                  {s.teacher_name && (
                    <span className="text-xs text-muted-foreground">{s.teacher_name}</span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs font-medium text-primary">
                  <Clock className="size-3.5 shrink-0" />
                  <OccurrenceTime
                    isoDate={date.toISOString()}
                    mosqueTimezone={mosqueTz}
                  />
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground rtl:rotate-180" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Lesson series */}
      <section className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
          <BookOpen className="size-5 text-primary" />
          <span>{t('sections.series')}</span>
        </h2>

        {series.length === 0 ? (
          <Card>
            <CardContent className="py-6 text-sm text-muted-foreground">
              {t('sections.seriesEmpty')}
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {series.map((s) => {
              const [nextDate] = nextOccurrences(
                {
                  recurrence: s.recurrence,
                  days_of_week: s.days_of_week,
                  start_time: s.start_time,
                  starts_on: s.starts_on,
                  ends_on: s.ends_on,
                },
                mosqueTz,
                { from: now, count: 1 },
              )

              return (
                <Link key={s.id} href={`/lessons/${s.id}`} className="group block">
                  <Card className="h-full transition-colors group-hover:border-primary/40">
                    <CardHeader className="pb-2 text-start">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="default">{tLessons(`topics.${s.topic}`)}</Badge>
                        {s.audience !== 'everyone' && (
                          <Badge variant="secondary">
                            {tLessons(`audiences.${s.audience}`)}
                          </Badge>
                        )}
                        {s.level !== 'all' && (
                          <Badge variant="outline">{tLessons(`levels.${s.level}`)}</Badge>
                        )}
                      </div>
                      <CardTitle className="mt-1.5 text-base group-hover:text-primary">
                        {s.title}
                      </CardTitle>
                      {s.teacher_name && (
                        <CardDescription>{s.teacher_name}</CardDescription>
                      )}
                    </CardHeader>
                    {nextDate && (
                      <CardContent className="pt-0 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="size-3.5 text-primary" />
                          <OccurrenceTime
                            isoDate={nextDate.toISOString()}
                            mosqueTimezone={mosqueTz}
                          />
                        </span>
                      </CardContent>
                    )}
                  </Card>
                </Link>
              )
            })}
          </div>
        )}
      </section>

      {/* Announcements & events */}
      <section className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
          <Megaphone className="size-5 text-primary" />
          <span>{t('sections.announcements')}</span>
        </h2>

        {posts.length === 0 ? (
          <Card>
            <CardContent className="py-6 text-sm text-muted-foreground">
              {t('sections.announcementsEmpty')}
            </CardContent>
          </Card>
        ) : (
          <div className="flex flex-col gap-3">
            {posts.map((post) => {
              const dateText = new Intl.DateTimeFormat(locale, {
                dateStyle: 'medium',
                timeStyle: post.kind === 'event' && post.starts_at ? 'short' : undefined,
                timeZone: mosqueTz,
              }).format(new Date(post.starts_at ?? post.created_at))

              return (
                <Card key={post.id} id={`post-${post.id}`} className="scroll-mt-20">
                  <CardHeader className="pb-2 text-start">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant={post.kind === 'event' ? 'accent' : 'secondary'}>
                        {t(`postKind.${post.kind}`)}
                      </Badge>
                      <span className="text-xs text-muted-foreground">{dateText}</span>
                    </div>
                    <CardTitle className="text-base">{post.title}</CardTitle>
                  </CardHeader>
                  {post.body && (
                    <CardContent className="whitespace-pre-line text-sm text-muted-foreground">
                      {post.body}
                    </CardContent>
                  )}
                </Card>
              )
            })}
          </div>
        )}
      </section>

      {/* Listed circles */}
      <section className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
          <Users className="size-5 text-primary" />
          <span>{t('sections.circles')}</span>
        </h2>

        {circles.length === 0 ? (
          <Card>
            <CardContent className="py-6 text-sm text-muted-foreground">
              {t('sections.circlesEmpty')}
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {circles.map((circle) => (
              <Card key={circle.id}>
                <CardHeader className="text-start">
                  <Badge variant="outline" className="mb-1">
                    {t(`circleType.${circle.type}`)}
                  </Badge>
                  <CardTitle className="text-base">{circle.name}</CardTitle>
                  {circle.description && (
                    <CardDescription>{circle.description}</CardDescription>
                  )}
                </CardHeader>
              </Card>
            ))}
          </div>
        )}
      </section>
    </article>
  )
}
