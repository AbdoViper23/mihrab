import {
  isLessonAudience,
  isLessonTopic,
  type LessonAudience,
  type LessonTopic,
} from '@/core/discover'

/** The Explore filters, as carried in the URL (`/explore?q=&topic=&day=&audience=&lat=&lng=&loc=`). */
export interface DiscoverState {
  query: string
  topic: LessonTopic | null
  day: number | null
  audience: LessonAudience | null
  lat: number | null
  lng: number | null
  /** Location fell back to the demo city (Cairo) because geolocation was unavailable. */
  locationFallback: boolean
}

export type DiscoverSearchParams = Record<string, string | string[] | undefined>

export const EXPLORE_PATH = '/explore'

function first(value: string | string[] | undefined): string | undefined {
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
  if (!Number.isInteger(num) || num < 0 || num > 6 || String(num) !== raw.trim()) return null
  return num
}

/** Reads the filters from searchParams; invalid values are ignored, never thrown. */
export function parseDiscoverParams(params: DiscoverSearchParams): DiscoverState {
  const rawTopic = first(params.topic)
  const rawAudience = first(params.audience)
  const lat = parseCoordinate(first(params.lat), -90, 90)
  const lng = parseCoordinate(first(params.lng), -180, 180)
  const hasCoords = lat !== null && lng !== null
  return {
    query: first(params.q)?.trim() ?? '',
    topic: isLessonTopic(rawTopic) ? rawTopic : null,
    day: parseDay(first(params.day)),
    audience: isLessonAudience(rawAudience) ? rawAudience : null,
    lat: hasCoords ? lat : null,
    lng: hasCoords ? lng : null,
    locationFallback: hasCoords && first(params.loc) === 'cairo',
  }
}

export function hasAnyFilter(state: DiscoverState): boolean {
  return Boolean(
    state.query || state.topic || state.day !== null || state.audience || state.lat !== null,
  )
}

/** `/explore?…` for `state` with `patch` applied (same param contract as the old `/`). */
export function buildDiscoverHref(state: DiscoverState, patch: Partial<DiscoverState> = {}): string {
  const next = { ...state, ...patch }
  const params = new URLSearchParams()
  if (next.query.trim()) params.set('q', next.query.trim())
  if (next.topic) params.set('topic', next.topic)
  if (next.day !== null) params.set('day', String(next.day))
  if (next.audience) params.set('audience', next.audience)
  if (next.lat !== null && next.lng !== null) {
    params.set('lat', next.lat.toFixed(4))
    params.set('lng', next.lng.toFixed(4))
    if (next.locationFallback) params.set('loc', 'cairo')
  }
  const qs = params.toString()
  return qs ? `${EXPLORE_PATH}?${qs}` : EXPLORE_PATH
}
