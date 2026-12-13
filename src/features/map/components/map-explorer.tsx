'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { ChevronRight, Clock, Loader2, LocateFixed } from 'lucide-react'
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
import { formatOccurrence, nextOccurrences } from '@/core/schedule'
import type { MosqueMarker } from '@/features/map/components/mosque-map'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

const MosqueMap = dynamic(
  () => import('@/features/map/components/mosque-map').then((mod) => mod.MosqueMap),
  {
    ssr: false,
    loading: () => <Skeleton className="h-full w-full rounded-xl" />,
  },
)

interface QuickCity {
  key: 'cityCairo' | 'cityToronto' | 'cityLondon'
  lat: number
  lng: number
  zoom: number
}

const QUICK_CITIES: readonly QuickCity[] = [
  { key: 'cityCairo', lat: 30.0444, lng: 31.2357, zoom: 11 },
  { key: 'cityToronto', lat: 43.6532, lng: -79.3832, zoom: 11 },
  { key: 'cityLondon', lat: 51.5072, lng: -0.1276, zoom: 11 },
]

export interface MapExplorerProps {
  initialMosques: MapMosque[]
}

interface UpcomingLessonItem {
  id: string
  title: string
  formattedTime: string
}

function computeNextTwoLessons(
  seriesList: LessonSeriesRow[],
  mosqueTimezone: string,
  viewerTz: string,
  locale: string,
): UpcomingLessonItem[] {
  const now = new Date()
  const items: Array<{ id: string; title: string; date: Date }> = []

  for (const s of seriesList) {
    const [nextDate] = nextOccurrences(
      {
        recurrence: s.recurrence,
        days_of_week: s.days_of_week,
        start_time: s.start_time,
        starts_on: s.starts_on,
        ends_on: s.ends_on,
      },
      mosqueTimezone,
      { from: now, count: 1 },
    )
    if (nextDate) {
      items.push({ id: s.id, title: s.title, date: nextDate })
    }
  }

  items.sort((a, b) => a.date.getTime() - b.date.getTime())

  return items.slice(0, 2).map((item) => ({
    id: item.id,
    title: item.title,
    formattedTime: formatOccurrence(item.date, viewerTz, mosqueTimezone, {
      now,
      locale,
    }),
  }))
}

export function MapExplorer({ initialMosques }: MapExplorerProps) {
  const t = useTranslations('map')
  const locale = useLocale()
  const supabase = useMemo(() => createClient(), [])

  const [mosques, setMosques] = useState<MapMosque[]>(initialMosques)
  const [center, setCenter] = useState<{ lat: number; lng: number }>({
    lat: DEFAULT_DEMO_CITY.lat,
    lng: DEFAULT_DEMO_CITY.lng,
  })
  const [zoom, setZoom] = useState<number>(11)
  const [loadingViewport, setLoadingViewport] = useState(false)
  const [locating, setLocating] = useState(false)
  const [viewerTz, setViewerTz] = useState<string>('UTC')

  const [lessonsByMosque, setLessonsByMosque] = useState<Record<string, LessonSeriesRow[]>>({})
  const [loadingLessonsFor, setLoadingLessonsFor] = useState<string | null>(null)

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const fetchSeqRef = useRef(0)

  useEffect(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
      if (tz) setViewerTz(tz)
    } catch {
      // keep UTC fallback
    }
  }, [])

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [])

  const mosqueMap = useMemo(() => {
    const map = new Map<string, MapMosque>()
    for (const m of mosques) {
      map.set(m.id, m)
    }
    return map
  }, [mosques])

  const markers: MosqueMarker[] = useMemo(
    () =>
      mosques.map((m) => ({
        id: m.id,
        lat: m.lat,
        lng: m.lng,
        label: m.name,
        status: m.status,
      })),
    [mosques],
  )

  const handleMoveEnd = useCallback(
    (bounds: ViewportBbox) => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current)
      }

      debounceRef.current = setTimeout(async () => {
        const seq = ++fetchSeqRef.current
        setLoadingViewport(true)
        try {
          const rows = await mosquesInView(supabase, bounds, 300)
          if (seq === fetchSeqRef.current) {
            setMosques(rows)
          }
        } catch {
          if (seq === fetchSeqRef.current) {
            toast.error(t('notices.loadError'))
          }
        } finally {
          if (seq === fetchSeqRef.current) {
            setLoadingViewport(false)
          }
        }
      }, 300)
    },
    [supabase, t],
  )

  const handleMarkerClick = useCallback(
    async (mosqueId: string) => {
      if (lessonsByMosque[mosqueId]) return
      setLoadingLessonsFor(mosqueId)
      try {
        const rows = await getMosqueActiveLessons(supabase, mosqueId)
        setLessonsByMosque((prev) => ({ ...prev, [mosqueId]: rows }))
      } catch {
        setLessonsByMosque((prev) => ({ ...prev, [mosqueId]: [] }))
      } finally {
        setLoadingLessonsFor((current) => (current === mosqueId ? null : current))
      }
    },
    [lessonsByMosque, supabase],
  )

  const handleLocateMe = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      toast.info(t('notices.locationUnavailable'))
      setCenter({ lat: DEFAULT_DEMO_CITY.lat, lng: DEFAULT_DEMO_CITY.lng })
      setZoom(11)
      return
    }

    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false)
        setCenter({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        })
        setZoom(13)
      },
      () => {
        setLocating(false)
        toast.info(t('notices.locationDenied'))
        setCenter({ lat: DEFAULT_DEMO_CITY.lat, lng: DEFAULT_DEMO_CITY.lng })
        setZoom(11)
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300_000 },
    )
  }

  const renderPopup = useCallback(
    (id: string) => {
      const mosque = mosqueMap.get(id)
      if (!mosque) return null

      const isLoadingLessons = loadingLessonsFor === id && !lessonsByMosque[id]
      const series = lessonsByMosque[id] ?? []
      const upcoming = computeNextTwoLessons(series, mosque.timezone, viewerTz, locale)

      return (
        <div className="flex max-w-[260px] flex-col gap-2.5 p-1 text-start">
          <div className="flex flex-col gap-1">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-sm font-semibold leading-snug text-foreground">
                {mosque.name}
              </h3>
              <Badge
                variant={mosque.status === 'unclaimed' ? 'secondary' : 'default'}
                className="shrink-0 text-[10px]"
              >
                {t(`popup.status.${mosque.status}`)}
              </Badge>
            </div>
            {mosque.city && (
              <p className="text-xs text-muted-foreground">{mosque.city}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5 border-t pt-2">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              {t('popup.nextLessons')}
            </p>
            {isLoadingLessons ? (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Loader2 className="size-3 animate-spin" />
                <span>{t('popup.loadingLessons')}</span>
              </p>
            ) : upcoming.length === 0 ? (
              <p className="text-xs text-muted-foreground">{t('popup.noLessons')}</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {upcoming.map((lesson) => (
                  <li key={lesson.id} className="text-xs">
                    <Link
                      href={`/lessons/${lesson.id}`}
                      className="font-medium text-foreground hover:text-primary hover:underline"
                    >
                      {lesson.title}
                    </Link>
                    <div className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Clock className="size-3 shrink-0" />
                      <span>{lesson.formattedTime}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t pt-2">
            <Button asChild size="sm" className="h-7 flex-1 text-xs">
              <Link href={`/mosques/${mosque.slug}`}>
                <span>{t('popup.viewMosque')}</span>
                <ChevronRight className="size-3.5 rtl:rotate-180" />
              </Link>
            </Button>
            {mosque.status === 'unclaimed' && (
              <Button asChild variant="outline" size="sm" className="h-7 text-xs">
                <Link href={`/mosques/${mosque.slug}/claim`}>
                  {t('popup.claimMosque')}
                </Link>
              </Button>
            )}
          </div>
        </div>
      )
    },
    [lessonsByMosque, loadingLessonsFor, locale, mosqueMap, t, viewerTz],
  )

  return (
    <div className="flex flex-col gap-3">
      {/* Top toolbar: title/count + quick city buttons + Locate me */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-start">
          <h1 className="text-lg font-semibold text-foreground sm:text-xl">
            {t('title')}
          </h1>
          <span className="text-xs text-muted-foreground">
            {loadingViewport
              ? t('controls.loadingMosques')
              : t('controls.mosquesCount', { count: mosques.length })}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {QUICK_CITIES.map((city) => (
            <Button
              key={city.key}
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setCenter({ lat: city.lat, lng: city.lng })
                setZoom(city.zoom)
              }}
              className="h-8 px-2.5 text-xs"
            >
              {t(`controls.${city.key}`)}
            </Button>
          ))}
          <Button
            type="button"
            size="sm"
            onClick={handleLocateMe}
            disabled={locating}
            className="h-8 px-3 text-xs"
          >
            {locating ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <LocateFixed className="size-3.5" />
            )}
            <span>{locating ? t('controls.locating') : t('controls.locateMe')}</span>
          </Button>
        </div>
      </div>

      {/* Full-height map container */}
      <div className="relative h-[calc(100dvh-14rem)] min-h-[400px] w-full overflow-hidden rounded-xl border bg-muted md:h-[calc(100dvh-11rem)]">
        <MosqueMap
          markers={markers}
          center={center}
          zoom={zoom}
          onMarkerClick={handleMarkerClick}
          onMoveEnd={handleMoveEnd}
          renderPopup={renderPopup}
        />
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 rounded-lg border bg-card px-3 py-2 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <span
            className="inline-block size-3 shrink-0 rounded-full border-2 border-brand-gold bg-brand-navy"
            aria-hidden="true"
          />
          <span>{t('legend.claimed')}</span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="inline-block size-3 shrink-0 rounded-full bg-[#8A8F9C]"
            aria-hidden="true"
          />
          <span>{t('legend.unclaimed')}</span>
        </div>
      </div>
    </div>
  )
}
