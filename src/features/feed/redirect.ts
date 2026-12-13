/**
 * Home used to be the discover page, so old links look like `/?topic=tafsir&day=4`.
 * Those now belong to `/explore`. Pure: takes Next's searchParams object.
 */
export const DISCOVER_PARAMS = ['q', 'topic', 'day', 'audience', 'lat', 'lng', 'loc'] as const

export type SearchParamsRecord = Record<string, string | string[] | undefined>

/**
 * `/explore?…` with the discover params (repeated values kept, in a stable order) when the
 * request carries at least one non-empty discover param; otherwise null (render Home).
 * Home-only params such as `feed` are dropped.
 */
export function discoverRedirectTarget(params: SearchParamsRecord): string | null {
  const out = new URLSearchParams()
  let found = false
  for (const key of DISCOVER_PARAMS) {
    const raw = params[key]
    const values = Array.isArray(raw) ? raw : raw === undefined ? [] : [raw]
    for (const value of values) {
      if (value.trim() === '') continue
      out.append(key, value)
      found = true
    }
  }
  return found ? `/explore?${out.toString()}` : null
}
