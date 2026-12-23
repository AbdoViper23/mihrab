'use client'

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import {
  CaretRightIcon,
  CircleNotchIcon,
  ClockIcon,
  CrosshairSimpleIcon,
  MagnifyingGlassIcon,
  NavigationArrowIcon,
  XCircleIcon,
  XIcon,
} from '@phosphor-icons/react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import {
  DEFAULT_DEMO_CITY,
  getMosqueActiveLessons,
  mosquesInView,
  type MapMosque,
  type ViewportBbox,
} from '@/core/discover'
import type { LessonSeriesRow } from '@/core/mosques'
import { nextOccurrences } from '@/core/schedule'
import { BackButton } from '@/components/shell/back-button'
import { MosqueAvatar } from '@/components/social/mosque-avatar'
import { VerifiedSeal } from '@/components/social/verified-seal'
import { occurrenceParts } from '@/features/feed/format'
import type { MosqueMarker } from '@/features/map/components/mosque-map'
import { cn } from '@/lib/utils'

const MosqueMap = dynamic(
  () => import('@/features/map/components/mosque-map').then((mod) => mod.MosqueMap),
  {
    ssr: false,
    loading: () => <div className="h-full w-full animate-pulse bg-muted" />,
  },
)

interface QuickCity {
  key: 'cityCairo' | 'cityLondon' | 'cityToronto'
  lat: number
  lng: number
  zoom: number
}

const QUICK_CITIES: readonly QuickCity[] = [
  { key: 'cityCairo', lat: 30.0444, lng: 31.2357, zoom: 11 },
  { key: 'cityLondon', lat: 51.5072, lng: -0.1276, zoom: 11 },
  { key: 'cityToronto', lat: 43.6532, lng: -79.3832, zoom: 11 },
]

/** Floating controls on the map are overlays: the one place the system allows a shadow. */
const floating = 'bg-background shadow-[0_2px_10px_rgb(16_22_36/0.16)]'

export interface MapExplorerProps {
  initialMosques: MapMosque[]
}

interface UpcomingLesson {
  id: string
  title: string
  when: string
}

export function MapExplorer({ initialMosques }: MapExplorerProps) {
  const t = useTranslations('map')
  const locale = useLocale()
  const supabase = useMemo(() => createClient(), [])

  const [mosques, setMosques] = useState<MapMosque[]>(initialMosques)
  const [center, setCenter] = useState<{ lat: number; lng: number }>({ lat: DEFAULT_DEMO_CITY.lat, lng: DEFAULT_DEMO_CITY.lng })
  const [zoom, setZoom] = useState(11)
  const [recenterKey, setRecenterKey] = useState(0)
  const [loadingViewport, setLoadingViewport] = useState(false)
  const [locating, setLocating] = useState(false)
  const [selected, setSelected] = useState<MapMosque | null>(null)
  const [lessonsByMosque, setLessonsByMosque] = useState<Record<string, LessonSeriesRow[]>>({})

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const fetchSeqRef = useRef(0)

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [])

  const markers: MosqueMarker[] = useMemo(
    () => mosques.map((m) => ({ id: m.id, lat: m.lat, lng: m.lng, label: m.name, status: m.status })),
    [mosques],
  )

  const handleMoveEnd = useCallback(
    (bounds: ViewportBbox) => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
      debounceRef.current = setTimeout(async () => {
        const seq = ++fetchSeqRef.current
        setLoadingViewport(true)
        try {
          const rows = await mosquesInView(supabase, bounds, 300)
          if (seq === fetchSeqRef.current) setMosques(rows)
        } catch {
          if (seq === fetchSeqRef.current) toast.error(t('notices.loadError'))
        } finally {
          if (seq === fetchSeqRef.current) setLoadingViewport(false)
        }
      }, 300)
    },
    [supabase, t],
  )

  const loadLessons = useCallback(
    async (mosqueId: string) => {
      if (lessonsByMosque[mosqueId]) return
      try {
        const rows = await getMosqueActiveLessons(supabase, mosqueId)
        setLessonsByMosque((prev) => ({ ...prev, [mosqueId]: rows }))
      } catch {
        setLessonsByMosque((prev) => ({ ...prev, [mosqueId]: [] }))
      }
    },
    [lessonsByMosque, supabase],
  )

  const select = useCallback(
    (mosque: MapMosque | null) => {
      setSelected(mosque)
      if (mosque) void loadLessons(mosque.id)
    },
    [loadLessons],
  )

  const handleMarkerClick = useCallback(
    (id: string) => select(mosques.find((m) => m.id === id) ?? null),
    [mosques, select],
  )

  const flyTo = (lat: number, lng: number, nextZoom: number) => {
    setCenter({ lat, lng })
    setZoom(nextZoom)
    setRecenterKey((k) => k + 1)
  }

  function fallBackToCairo(message: string) {
    toast.info(message)
    flyTo(DEFAULT_DEMO_CITY.lat, DEFAULT_DEMO_CITY.lng, 11)
  }

  function handleLocateMe() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      fallBackToCairo(t('notices.locationUnavailable'))
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false)
        flyTo(position.coords.latitude, position.coords.longitude, 13)
      },
      () => {
        setLocating(false)
        fallBackToCairo(t('notices.locationDenied'))
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300_000 },
    )
  }

  const upcoming = useMemo<UpcomingLesson[] | null>(() => {
    if (!selected) return null
    const series = lessonsByMosque[selected.id]
    if (!series) return null
    const now = new Date()
    return series
      .flatMap((s) => {
        const [next] = nextOccurrences(s, selected.timezone, { from: now, count: 1 })
        return next ? [{ s, next }] : []
      })
      .sort((a, b) => a.next.getTime() - b.next.getTime())
      .slice(0, 2)
      .map(({ s, next }) => {
        const p = occurrenceParts(next, selected.timezone, now, locale)
        return { id: s.id, title: s.title, when: `${p.weekday} ${p.time} · ${p.relative}` }
      })
  }, [lessonsByMosque, locale, selected])

  return (
    <div
      data-bleed=""
      className="fixed inset-x-0 top-0 bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))] z-10 bg-muted md:start-[72px] md:bottom-0 lg:start-[244px]"
    >
      <h1 className="sr-only">{t('title')}</h1>
      <MosqueMap
        className="min-h-0"
        markers={markers}
        center={center}
        zoom={zoom}
        recenterKey={recenterKey}
        selectedId={selected?.id ?? null}
        showNavigation={false}
        clustered
        onMarkerClick={handleMarkerClick}
        onMapClick={() => setSelected(null)}
        onMoveEnd={handleMoveEnd}
      />

      {/* Top: back, search pill, city chips */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col gap-2 px-3 pt-[calc(env(safe-area-inset-top)+12px)]">
        <div className="pointer-events-auto mx-auto flex w-full max-w-[560px] items-center gap-2">
          <BackButton
            label={t('controls.back')}
            fallback="/"
            className={cn(floating, 'grid size-11 shrink-0 place-items-center rounded-full text-ink md:hidden')}
          />
          <MosqueSearch
            mosques={mosques}
            onPick={(m) => {
              flyTo(m.lat, m.lng, 15)
              select(m)
            }}
          />
        </div>
        <div
          role="group"
          aria-label={t('controls.cities')}
          className="no-scrollbar pointer-events-auto mx-auto flex w-full max-w-[560px] items-center gap-2 overflow-x-auto pb-2"
        >
          {QUICK_CITIES.map((city) => (
            <button
              key={city.key}
              type="button"
              onClick={() => flyTo(city.lat, city.lng, city.zoom)}
              className={cn(
                floating,
                'inline-flex h-[34px] shrink-0 items-center rounded-full px-3.5 text-small font-semibold text-ink transition-colors hover:bg-muted',
              )}
            >
              {t(`controls.${city.key}`)}
            </button>
          ))}

        </div>
      </div>

      {/* Bottom: Locate me, then the selected mosque's sheet. pb leaves the OSM credit visible. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col items-end gap-3 px-3 pb-9">
        <div className="flex w-full items-center justify-between gap-2">
          <span
            aria-live="polite"
            className="inline-flex h-[26px] min-w-0 items-center gap-1.5 truncate rounded-full bg-background/90 px-2.5 text-meta text-ink-2"
          >
            {loadingViewport && <CircleNotchIcon className="size-3.5 animate-spin" />}
            {loadingViewport
              ? t('controls.loadingMosques')
              : t('controls.mosquesCount', { count: mosques.length })}
          </span>
          <button
            type="button"
            onClick={handleLocateMe}
            disabled={locating}
            className={cn(
              floating,
              'pointer-events-auto inline-flex h-11 items-center gap-2 rounded-full ps-3.5 pe-4 text-small font-semibold text-ink transition-colors hover:bg-muted disabled:opacity-80',
            )}
          >
            {locating ? (
              <CircleNotchIcon className="size-[22px] animate-spin" />
            ) : (
              <CrosshairSimpleIcon className="size-[22px]" />
            )}
            {locating ? t('controls.locating') : t('controls.locateMe')}
          </button>
        </div>

        {selected && (
          <MosqueSheet
            mosque={selected}
            upcoming={upcoming}
            onClose={() => setSelected(null)}
          />
        )}
      </div>
    </div>
  )
}

/** Search pill: matches mosques loaded on the map; falls back to a lesson search on Explore. */
function MosqueSearch({
  mosques,
  onPick,
}: {
  mosques: MapMosque[]
  onPick: (mosque: MapMosque) => void
}) {
  const t = useTranslations('map.search')
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const listId = useId()
  const q = query.trim().toLocaleLowerCase()

  const matches = useMemo(() => {
    if (!q) return []
    return mosques
      .filter((m) => `${m.name} ${m.city ?? ''}`.toLocaleLowerCase().includes(q))
      .sort((a, b) => Number(b.status !== 'unclaimed') - Number(a.status !== 'unclaimed'))
      .slice(0, 6)
  }, [mosques, q])

  function pick(m: MapMosque) {
    onPick(m)
    setQuery(m.name)
    setOpen(false)
  }

  return (
    <div className="relative min-w-0 flex-1">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          if (matches[0]) pick(matches[0])
        }}
        className={cn(
          floating,
          'flex h-11 items-center gap-2 rounded-full px-3.5 focus-within:shadow-[0_0_0_2px_var(--ink),0_2px_10px_rgb(16_22_36/0.16)]',
        )}
      >
        <MagnifyingGlassIcon aria-hidden="true" className="size-5 shrink-0 text-ink-2" />
        <input
          type="search"
          enterKeyHint="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen(false)
          }}
          placeholder={t('placeholder')}
          aria-label={t('label')}
          role="combobox"
          aria-autocomplete="list"
          aria-controls={listId}
          aria-expanded={open && Boolean(q)}
          className="min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-ink-2 [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setQuery('')}
            aria-label={t('clear')}
            className="-me-1.5 grid size-8 shrink-0 place-items-center rounded-full text-ink-2 hover:text-ink"
          >
            <XCircleIcon weight="fill" className="size-[18px]" />
          </button>
        )}
      </form>

      {open && q && (
        <ul
          id={listId}
          className={cn(floating, 'absolute inset-x-0 top-[calc(100%+6px)] z-20 overflow-hidden rounded-2xl py-1.5')}
        >
          {matches.length === 0 && (
            <li className="px-4 py-2.5 text-small text-ink-2">{t('noMatches')}</li>
          )}
          {matches.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(m)}
                className="flex w-full items-center gap-3 px-3.5 py-2 text-start hover:bg-muted"
              >
                <MosqueAvatar name={m.name} size={32} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1 text-name font-semibold">
                    <span className="truncate">{m.name}</span>
                    {m.status === 'verified' && <VerifiedSeal />}
                  </span>
                  {m.city && <span className="block truncate text-meta text-ink-2">{m.city}</span>}
                </span>
              </button>
            </li>
          ))}
          <li className="mt-1 border-t border-line pt-1">
            <Link
              href={`/explore?q=${encodeURIComponent(query.trim())}`}
              onMouseDown={(e) => e.preventDefault()}
              className="flex items-center gap-3 px-3.5 py-2.5 text-small font-semibold hover:bg-muted"
            >
              <MagnifyingGlassIcon className="size-5 text-ink-2" />
              <span className="min-w-0 flex-1 truncate">{t('lessons', { query: query.trim() })}</span>
            </Link>
          </li>
        </ul>
      )}
    </div>
  )
}

/** The selected mosque as a bottom sheet card (full width on phones, 380px on desktop). */
function MosqueSheet({
  mosque,
  upcoming,
  onClose,
}: {
  mosque: MapMosque
  upcoming: UpcomingLesson[] | null
  onClose: () => void
}) {
  const t = useTranslations('map.sheet')
  const unclaimed = mosque.status === 'unclaimed'
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${mosque.lat},${mosque.lng}`

  return (
    <section
      aria-label={mosque.name}
      className={cn(
        floating,
        'pointer-events-auto w-full rounded-2xl p-4 shadow-[0_8px_28px_rgb(16_22_36/0.22)] md:w-[380px] md:self-start',
      )}
    >
      <div className="flex items-start gap-3">
        <MosqueAvatar name={mosque.name} size={48} />
        <div className="min-w-0 flex-1 pt-0.5">
          <h2 className="flex items-center gap-1 text-heading font-semibold leading-snug">
            <span className="truncate">{mosque.name}</span>
            {mosque.status === 'verified' && <VerifiedSeal className="size-4" />}
          </h2>
          <p className="truncate text-small text-ink-2">
            {mosque.address || mosque.city
              ? [mosque.address, mosque.city]
                  .filter(Boolean)
                  .map((part, i) => (
                    <span key={i}>
                      {i > 0 && ' · '}
                      <bdi>{part}</bdi>
                    </span>
                  ))
              : t(`status.${mosque.status}`)}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('close')}
          className="-me-2 -mt-2 grid size-10 shrink-0 place-items-center rounded-full text-ink-2 hover:bg-muted hover:text-ink"
        >
          <XIcon className="size-5" />
        </button>
      </div>

      {unclaimed ? (
        <p className="mt-3 rounded-[10px] bg-muted px-3 py-2 text-small text-ink-2">
          {t('unclaimedHint')}{' '}
          <Link href={`/mosques/${mosque.slug}/claim`} className="font-semibold text-ink underline-offset-2 hover:underline">
            {t('claimMosque')}
          </Link>
        </p>
      ) : (
        <div className="mt-3">
          <h3 className="text-meta font-semibold text-ink-2">{t('nextLessons')}</h3>
          {upcoming === null ? (
            <p className="mt-1.5 flex items-center gap-1.5 text-small text-ink-2">
              <CircleNotchIcon className="size-4 animate-spin" />
              {t('loadingLessons')}
            </p>
          ) : upcoming.length === 0 ? (
            <p className="mt-1.5 text-small text-ink-2">{t('noLessons')}</p>
          ) : (
            <ul className="mt-1 flex flex-col">
              {upcoming.map((lesson) => (
                <li key={lesson.id}>
                  <Link
                    href={`/lessons/${lesson.id}`}
                    className="-mx-2 flex flex-col rounded-[8px] px-2 py-1.5 hover:bg-muted"
                  >
                    <span className="truncate text-name font-semibold">{lesson.title}</span>
                    <span className="flex items-center gap-1 text-meta text-ink-2">
                      <ClockIcon className="size-3.5 shrink-0" />
                      {lesson.when}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Link
          href={`/mosques/${mosque.slug}`}
          className="inline-flex h-9 items-center justify-center gap-1 rounded-[8px] bg-ink px-3 text-small font-semibold text-on-ink hover:bg-ink/90"
        >
          <span className="truncate">{t('viewMosque')}</span>
          <CaretRightIcon className="size-4 shrink-0 rtl:-scale-x-100" />
        </Link>
        <a
          href={directions}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[8px] bg-fill px-3 text-small font-semibold text-ink hover:bg-fill-2"
        >
          <NavigationArrowIcon className="size-4 shrink-0" />
          {t('directions')}
        </a>
      </div>
    </section>
  )
}
