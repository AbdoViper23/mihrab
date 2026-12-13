'use client'

import { useCallback, useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { LocateFixed, Loader2, RotateCcw, Search, X } from 'lucide-react'
import { toast } from 'sonner'
import {
  DEFAULT_DEMO_CITY,
  LESSON_AUDIENCES,
  LESSON_TOPICS,
  type LessonAudience,
  type LessonTopic,
} from '@/core/discover'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export interface DiscoverFiltersProps {
  query: string
  topic: LessonTopic | null
  day: number | null
  audience: LessonAudience | null
  lat: number | null
  lng: number | null
  locationFallback: boolean
}

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const

export function DiscoverFilters({
  query,
  topic,
  day,
  audience,
  lat,
  lng,
  locationFallback,
}: DiscoverFiltersProps) {
  const router = useRouter()
  const t = useTranslations('discover')
  const tLessons = useTranslations('lessons')

  const [searchText, setSearchText] = useState(query)
  const [locating, setLocating] = useState(false)
  const [todayDow, setTodayDow] = useState<number | null>(null)
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    setSearchText(query)
  }, [query])

  useEffect(() => {
    setTodayDow(new Date().getDay())
  }, [])

  const tomorrowDow = todayDow === null ? null : (todayDow + 1) % 7
  const nearMeActive = lat !== null && lng !== null
  const hasAnyFilter = Boolean(
    query.trim() || topic || day !== null || audience || nearMeActive,
  )

  const navigateWith = useCallback(
    (patch: {
      q?: string | null
      topic?: LessonTopic | null
      day?: number | null
      audience?: LessonAudience | null
      lat?: number | null
      lng?: number | null
      loc?: 'cairo' | null
    }) => {
      const next = {
        q: patch.q !== undefined ? patch.q : query,
        topic: patch.topic !== undefined ? patch.topic : topic,
        day: patch.day !== undefined ? patch.day : day,
        audience: patch.audience !== undefined ? patch.audience : audience,
        lat: patch.lat !== undefined ? patch.lat : lat,
        lng: patch.lng !== undefined ? patch.lng : lng,
        loc: patch.loc !== undefined ? patch.loc : locationFallback ? 'cairo' : null,
      }

      const params = new URLSearchParams()
      if (next.q && next.q.trim()) params.set('q', next.q.trim())
      if (next.topic) params.set('topic', next.topic)
      if (next.day !== null && next.day !== undefined) params.set('day', String(next.day))
      if (next.audience) params.set('audience', next.audience)
      if (next.lat !== null && next.lng !== null) {
        params.set('lat', next.lat.toFixed(4))
        params.set('lng', next.lng.toFixed(4))
        if (next.loc === 'cairo') params.set('loc', 'cairo')
      }

      const qs = params.toString()
      startTransition(() => {
        router.replace(qs ? `/?${qs}` : '/', { scroll: false })
      })
    },
    [audience, day, lat, lng, locationFallback, query, router, topic],
  )

  const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    navigateWith({ q: searchText })
  }

  const handleClearSearch = () => {
    setSearchText('')
    navigateWith({ q: null })
  }

  const handleNearMeToggle = () => {
    if (nearMeActive) {
      navigateWith({ lat: null, lng: null, loc: null })
      return
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      toast.info(t('filters.nearMeUnavailable'))
      navigateWith({
        lat: DEFAULT_DEMO_CITY.lat,
        lng: DEFAULT_DEMO_CITY.lng,
        loc: 'cairo',
      })
      return
    }

    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false)
        navigateWith({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          loc: null,
        })
      },
      () => {
        setLocating(false)
        toast.info(t('filters.nearMeFallbackNotice'))
        navigateWith({
          lat: DEFAULT_DEMO_CITY.lat,
          lng: DEFAULT_DEMO_CITY.lng,
          loc: 'cairo',
        })
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300_000 },
    )
  }

  const handleReset = () => {
    setSearchText('')
    startTransition(() => {
      router.replace('/', { scroll: false })
    })
  }

  const selectToday = () => {
    const dow = todayDow ?? new Date().getDay()
    navigateWith({ day: day === dow ? null : dow })
  }

  const selectTomorrow = () => {
    const dow = tomorrowDow ?? (new Date().getDay() + 1) % 7
    navigateWith({ day: day === dow ? null : dow })
  }

  return (
    <div className="relative z-10 -mt-16 flex flex-col gap-4 rounded-2xl border bg-card p-4 shadow-[0_18px_40px_-18px_rgba(27,42,74,0.45)] sm:mx-6 sm:p-5">
      {/* Search row + Audience + Near me */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <form onSubmit={handleSearchSubmit} className="relative flex flex-1 items-center gap-2">
          <div className="relative flex-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={t('filters.searchPlaceholder')}
              aria-label={t('filters.searchLabel')}
              className="ps-9 pe-9"
            />
            {searchText && (
              <button
                type="button"
                onClick={handleClearSearch}
                aria-label={t('filters.clearSearch')}
                className="absolute end-2.5 top-1/2 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
          <Button type="submit" size="default" disabled={isPending}>
            {t('filters.searchButton')}
          </Button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={audience ?? 'all'}
            onValueChange={(value) =>
              navigateWith({
                audience: value === 'all' ? null : (value as LessonAudience),
              })
            }
          >
            <SelectTrigger
              aria-label={t('filters.audienceLabel')}
              className="w-full min-w-[140px] sm:w-[160px]"
            >
              <SelectValue placeholder={t('filters.allAudiences')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('filters.allAudiences')}</SelectItem>
              {LESSON_AUDIENCES.map((aud) => (
                <SelectItem key={aud} value={aud}>
                  {tLessons(`audiences.${aud}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            type="button"
            variant={nearMeActive ? 'default' : 'outline'}
            onClick={handleNearMeToggle}
            disabled={locating || isPending}
            className="flex-1 sm:flex-none"
          >
            {locating ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <LocateFixed className="size-4" />
            )}
            <span>
              {locating
                ? t('filters.nearMeLoading')
                : nearMeActive
                  ? t('filters.nearMeActive')
                  : t('filters.nearMe')}
            </span>
          </Button>

          {hasAnyFilter && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleReset}
              disabled={isPending}
              className="text-muted-foreground"
            >
              <RotateCcw className="size-3.5" />
              <span>{t('filters.reset')}</span>
            </Button>
          )}
        </div>
      </div>

      {/* Topic chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <Button
          type="button"
          size="sm"
          variant={topic === null ? 'default' : 'outline'}
          onClick={() => navigateWith({ topic: null })}
          className="h-8 shrink-0 rounded-full px-3 text-xs"
        >
          {t('filters.allTopics')}
        </Button>
        {LESSON_TOPICS.map((item) => (
          <Button
            key={item}
            type="button"
            size="sm"
            variant={topic === item ? 'default' : 'outline'}
            onClick={() => navigateWith({ topic: topic === item ? null : item })}
            className="h-8 shrink-0 rounded-full px-3 text-xs"
          >
            {tLessons(`topics.${item}`)}
          </Button>
        ))}
      </div>

      {/* Day picker: Any day, Today, Tomorrow, Sun..Sat */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="me-1 text-xs font-medium text-muted-foreground">
          {t('filters.dayLabel')}:
        </span>
        <Button
          type="button"
          size="sm"
          variant={day === null ? 'secondary' : 'ghost'}
          onClick={() => navigateWith({ day: null })}
          className="h-7 rounded-md px-2.5 text-xs"
        >
          {t('filters.anyDay')}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={todayDow !== null && day === todayDow ? 'default' : 'outline'}
          onClick={selectToday}
          className="h-7 rounded-md px-2.5 text-xs"
        >
          {t('filters.today')}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={tomorrowDow !== null && day === tomorrowDow ? 'default' : 'outline'}
          onClick={selectTomorrow}
          className="h-7 rounded-md px-2.5 text-xs"
        >
          {t('filters.tomorrow')}
        </Button>
        <span className="mx-1 hidden h-4 w-px bg-border sm:inline-block" aria-hidden="true" />
        {WEEKDAYS.map((dow) => (
          <Button
            key={dow}
            type="button"
            size="sm"
            variant={day === dow ? 'default' : 'ghost'}
            onClick={() => navigateWith({ day: day === dow ? null : dow })}
            className="h-7 rounded-md px-2 text-xs"
          >
            {tLessons(`days.${dow}`)}
          </Button>
        ))}
      </div>

      {/* Location status notice */}
      {nearMeActive && (
        <p className="text-start text-xs text-muted-foreground">
          {locationFallback
            ? t('filters.nearMeFallbackNotice')
            : t('filters.nearMeActiveNotice')}
        </p>
      )}
    </div>
  )
}
