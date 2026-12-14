'use client'

import { useEffect, useOptimistic, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import {
  ArrowCounterClockwiseIcon,
  CircleNotchIcon,
  CrosshairSimpleIcon,
  MagnifyingGlassIcon,
  XCircleIcon,
} from '@phosphor-icons/react'
import { toast } from 'sonner'
import {
  DEFAULT_DEMO_CITY,
  LESSON_AUDIENCES,
  LESSON_TOPICS,
  type LessonAudience,
} from '@/core/discover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { weekdayName } from '@/features/feed/format'
import { buildDiscoverHref, hasAnyFilter, type DiscoverState } from '../params'

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const

const chip =
  'relative inline-flex h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-small font-medium transition-colors before:absolute before:inset-x-0 before:-inset-y-[5px] before:content-[""] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60'
const chipOff = 'bg-fill text-ink hover:bg-fill-2'
const chipOn = 'bg-ink text-on-ink'

/** Shared URL navigation with optimistic chip state. */
function useDiscoverNavigation(state: DiscoverState) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [optimistic, setOptimistic] = useOptimistic(
    state,
    (current: DiscoverState, patch: Partial<DiscoverState>) => ({ ...current, ...patch }),
  )
  function navigate(patch: Partial<DiscoverState>, base: DiscoverState = state) {
    startTransition(() => {
      setOptimistic(patch)
      router.replace(buildDiscoverHref(base, patch), { scroll: false })
    })
  }
  return { optimistic, navigate, isPending }
}

/** The search pill in Explore's top bar (concept-final `.search`). */
export function ExploreSearch({ state }: { state: DiscoverState }) {
  const t = useTranslations('discover.filters')
  const [text, setText] = useState(state.query)
  const { navigate } = useDiscoverNavigation(state)

  useEffect(() => {
    setText(state.query)
  }, [state.query])

  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault()
        navigate({ query: text })
      }}
      className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-[10px] bg-fill px-3 focus-within:shadow-[0_0_0_2px_var(--ink)]"
    >
      <MagnifyingGlassIcon aria-hidden="true" className="size-5 shrink-0 text-ink-2" />
      <input
        type="search"
        enterKeyHint="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t('searchPlaceholder')}
        aria-label={t('searchLabel')}
        className="min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-ink-2 [&::-webkit-search-cancel-button]:hidden"
      />
      {text && (
        <button
          type="button"
          onClick={() => {
            setText('')
            navigate({ query: '' })
          }}
          aria-label={t('clearSearch')}
          className="-me-1 grid size-8 shrink-0 place-items-center rounded-full text-ink-2 hover:text-ink"
        >
          <XCircleIcon weight="fill" className="size-[18px]" />
        </button>
      )}
    </form>
  )
}

export interface DiscoverFiltersProps {
  state: DiscoverState
  /** `/explore?near=1` (Home's "Lessons near me"): ask for the location on arrival. */
  autoNearMe?: boolean
}

/** Topic chips, Near me, audience and day picker. All state lives in the URL. */
export function DiscoverFilters({ state, autoNearMe = false }: DiscoverFiltersProps) {
  const t = useTranslations('discover')
  const locale = useLocale()
  const router = useRouter()
  const { optimistic, navigate, isPending } = useDiscoverNavigation(state)
  const [locating, setLocating] = useState(false)
  const [todayDow, setTodayDow] = useState<number | null>(null)
  const autoRan = useRef(false)

  useEffect(() => {
    setTodayDow(new Date().getDay())
  }, [])

  const tomorrowDow = todayDow === null ? null : (todayDow + 1) % 7
  const nearMeActive = optimistic.lat !== null && optimistic.lng !== null
  const anyFilter = hasAnyFilter(optimistic)

  function fallBackToCairo(message: string) {
    toast.info(message)
    navigate({ lat: DEFAULT_DEMO_CITY.lat, lng: DEFAULT_DEMO_CITY.lng, locationFallback: true })
  }

  function locate() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      fallBackToCairo(t('filters.nearMeUnavailable'))
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false)
        navigate({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          locationFallback: false,
        })
      },
      () => {
        setLocating(false)
        fallBackToCairo(t('filters.nearMeFallbackNotice'))
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300_000 },
    )
  }

  function toggleNearMe() {
    if (nearMeActive) navigate({ lat: null, lng: null, locationFallback: false })
    else locate()
  }

  // "Lessons near me" from Home lands here with ?near=1: locate once, then drop the flag.
  useEffect(() => {
    if (!autoNearMe || autoRan.current) return
    autoRan.current = true
    if (state.lat !== null) {
      router.replace(buildDiscoverHref(state), { scroll: false })
      return
    }
    locate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoNearMe])

  // dow: null = "Any day"; -1 = Today/Tomorrow before mount (the client's day isn't known yet).
  const dayChip = (label: string, dow: number | null, key: string) => {
    const on = dow === null ? optimistic.day === null : optimistic.day === dow
    const resolve = () => {
      if (dow !== -1) return dow
      const today = new Date().getDay()
      return key === 'tomorrow' ? (today + 1) % 7 : today
    }
    return (
      <button
        key={key}
        type="button"
        aria-pressed={on}
        onClick={() => navigate({ day: dow === null || on ? null : resolve() })}
        className={cn(chip, on ? chipOn : chipOff)}
      >
        {label}
      </button>
    )
  }

  return (
    <div className={cn('flex flex-col gap-1 transition-opacity', isPending && 'opacity-80')}>
      {/* Topics */}
      <div
        role="group"
        aria-label={t('filters.topicsLabel')}
        className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-2 pt-1 md:flex-wrap md:overflow-visible"
      >
        <button
          type="button"
          aria-pressed={optimistic.topic === null}
          onClick={() => navigate({ topic: null })}
          className={cn(chip, optimistic.topic === null ? chipOn : chipOff)}
        >
          {t('filters.allTopics')}
        </button>
        {LESSON_TOPICS.map((topic) => {
          const on = optimistic.topic === topic
          return (
            <button
              key={topic}
              type="button"
              aria-pressed={on}
              onClick={() => navigate({ topic: on ? null : topic })}
              className={cn(chip, on ? chipOn : chipOff)}
            >
              {t(`topics.${topic}`)}
            </button>
          )
        })}
      </div>

      {/* Near me + audience + reset */}
      <div className="flex flex-wrap items-center gap-2 px-4 pb-2">
        <button
          type="button"
          aria-pressed={nearMeActive}
          onClick={toggleNearMe}
          disabled={locating}
          className={cn(
            chip,
            'ps-3 font-semibold',
            nearMeActive ? chipOn : 'bg-background text-ink shadow-[inset_0_0_0_1.5px_var(--ink)] hover:bg-muted',
          )}
        >
          {locating ? (
            <CircleNotchIcon className="size-[18px] animate-spin" />
          ) : (
            <CrosshairSimpleIcon weight={nearMeActive ? 'fill' : 'regular'} className="size-[18px]" />
          )}
          {locating ? t('filters.nearMeLoading') : t('filters.nearMe')}
        </button>

        <Select
          value={optimistic.audience ?? 'all'}
          onValueChange={(value) =>
            navigate({ audience: value === 'all' ? null : (value as LessonAudience) })
          }
        >
          <SelectTrigger
            aria-label={t('filters.audienceLabel')}
            className={cn(
              'h-[34px] w-auto gap-1.5 rounded-full border-0 px-3.5 text-small font-medium md:h-[34px] md:text-small',
              optimistic.audience ? 'bg-ink text-on-ink [&_svg]:text-on-ink/80' : 'bg-fill text-ink',
            )}
          >
            <SelectValue placeholder={t('filters.allAudiences')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('filters.allAudiences')}</SelectItem>
            {LESSON_AUDIENCES.map((aud) => (
              <SelectItem key={aud} value={aud}>
                {t(`audiences.${aud}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {anyFilter && (
          <button
            type="button"
            onClick={() =>
              navigate({
                query: '',
                topic: null,
                day: null,
                audience: null,
                lat: null,
                lng: null,
                locationFallback: false,
              })
            }
            className={cn(chip, 'ms-auto px-2.5 text-ink-2 hover:text-ink')}
          >
            <ArrowCounterClockwiseIcon className="size-4" />
            {t('filters.reset')}
          </button>
        )}
      </div>

      {/* Day */}
      <div
        role="group"
        aria-label={t('filters.dayLabel')}
        className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-2 md:flex-wrap md:overflow-visible"
      >
        {dayChip(t('filters.anyDay'), null, 'any')}
        {dayChip(t('filters.today'), todayDow ?? -1, 'today')}
        {dayChip(t('filters.tomorrow'), tomorrowDow ?? -1, 'tomorrow')}
        <span aria-hidden="true" className="mx-0.5 my-2 w-px shrink-0 bg-line" />
        {WEEKDAYS.map((dow) => dayChip(weekdayName(dow, locale, 'short'), dow, String(dow)))}
      </div>

      {nearMeActive && (
        <p className="px-4 pb-1 text-meta text-ink-2">
          {optimistic.locationFallback
            ? t('filters.nearMeFallbackNotice')
            : t('filters.nearMeActiveNotice')}
        </p>
      )}
    </div>
  )
}
