import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { BookOpen, Compass, MapPin } from 'lucide-react'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import {
  isLessonAudience,
  isLessonTopic,
  searchLessons,
  type LessonAudience,
  type LessonTopic,
} from '@/core/discover'
import type { SearchLessonsRow } from '@/core/lessons'
import { DiscoverFilters } from '@/features/discover/components/discover-filters'
import { LessonCard } from '@/features/lessons/components/lesson-card'
import { BrandSymbol } from '@/components/shell/brand-mark'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

interface DiscoverSearchParams {
  q?: string | string[]
  topic?: string | string[]
  day?: string | string[]
  audience?: string | string[]
  lat?: string | string[]
  lng?: string | string[]
  loc?: string | string[]
}

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

function parseCoordinate(raw: string | undefined, min: number, max: number): number | null {
  if (!raw) return null
  const num = Number.parseFloat(raw)
  if (!Number.isFinite(num) || num < min || num > max) return null
  return num
}

function parseDay(raw: string | undefined): number | null {
  if (!raw) return null
  const num = Number.parseInt(raw, 10)
  if (!Number.isInteger(num) || num < 0 || num > 6) return null
  return num
}

export default async function DiscoverPage({
  searchParams,
}: {
  searchParams: Promise<DiscoverSearchParams>
}) {
  const t = await getTranslations('discover')
  const rawParams = await searchParams

  const query = firstParam(rawParams.q)?.trim() ?? ''
  const rawTopic = firstParam(rawParams.topic)
  const topic: LessonTopic | null = isLessonTopic(rawTopic) ? rawTopic : null
  const day = parseDay(firstParam(rawParams.day))
  const rawAudience = firstParam(rawParams.audience)
  const audience: LessonAudience | null = isLessonAudience(rawAudience) ? rawAudience : null
  const lat = parseCoordinate(firstParam(rawParams.lat), -90, 90)
  const lng = parseCoordinate(firstParam(rawParams.lng), -180, 180)
  const hasCoords = lat !== null && lng !== null
  const locationFallback = hasCoords && firstParam(rawParams.loc) === 'cairo'

  if (!isSupabaseConfigured()) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardHeader className="text-start">
          <CardTitle>{t('notConfigured.title')}</CardTitle>
          <CardDescription>{t('notConfigured.description')}</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  let lessons: SearchLessonsRow[] = []
  let loadError = false

  try {
    const supabase = await createClient()
    lessons = await searchLessons(supabase, {
      query: query || null,
      topic,
      day,
      audience,
      lat: hasCoords ? lat : null,
      lng: hasCoords ? lng : null,
      radiusKm: hasCoords ? 50 : null,
      limit: 60,
    })
  } catch {
    loadError = true
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Hero — the halaqa arch from the logo, at full size */}
      <section className="on-navy relative -mx-4 -mt-4 overflow-hidden bg-brand-navy px-4 pb-24 pt-8 sm:mx-0 sm:mt-0 sm:rounded-3xl sm:px-10 sm:pb-28 sm:pt-12">
        <BrandSymbol
          variant="full"
          tone="ivory"
          dotOpacity={0.3}
          className="pointer-events-none absolute end-10 top-8 hidden size-72 md:block lg:end-20"
        />
        <div className="relative flex max-w-2xl flex-col gap-4 text-start">
          <h1 className="text-3xl font-semibold leading-tight tracking-tight text-brand-ivory sm:text-5xl">
            {t('hero.title')}
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-brand-ivory/75 sm:text-lg">
            {t('hero.subtitle')}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <Button asChild variant="gold" size="lg">
              <Link href="/map">
                <MapPin className="size-4" />
                <span>{t('hero.openMap')}</span>
              </Link>
            </Button>
            <Button asChild variant="ghost" size="lg" className="text-brand-ivory hover:bg-white/10">
              <Link href="/library">
                <BookOpen className="size-4" />
                <span>{t('hero.openLibrary')}</span>
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Filters */}
      <DiscoverFilters
        query={query}
        topic={topic}
        day={day}
        audience={audience}
        lat={hasCoords ? lat : null}
        lng={hasCoords ? lng : null}
        locationFallback={locationFallback}
      />

      {/* Results */}
      {loadError ? (
        <Card className="border-destructive/40">
          <CardContent className="py-8 text-center text-sm text-destructive">
            {t('errors.loadFailed')}
          </CardContent>
        </Card>
      ) : (
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between text-start">
            <p className="text-sm font-medium text-muted-foreground">
              {t('results.count', { count: lessons.length })}
            </p>
          </div>

          {lessons.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center gap-4 py-10 text-center">
                <Compass className="size-10 text-muted-foreground/60" aria-hidden="true" />
                <div className="flex flex-col gap-1">
                  <h2 className="text-base font-semibold text-foreground">
                    {t('results.emptyTitle')}
                  </h2>
                  <p className="max-w-md text-sm text-muted-foreground">
                    {t('results.emptyDescription')}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button asChild variant="outline" size="sm">
                    <Link href="/?topic=tafsir&day=4">
                      {t('results.suggestionTafsirThursday')}
                    </Link>
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <Link href="/?topic=quran">{t('results.suggestionQuran')}</Link>
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <Link href="/?topic=tajweed">{t('results.suggestionTajweed')}</Link>
                  </Button>
                  <Button asChild variant="default" size="sm">
                    <Link href="/">{t('results.suggestionAll')}</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {lessons.map((lesson) => (
                <LessonCard key={lesson.series_id} lesson={lesson} />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
