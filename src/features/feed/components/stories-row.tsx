import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { MapPinIcon } from '@phosphor-icons/react/dist/ssr'
import type { StoryMosque } from '@/core/feed'
import { MosqueAvatar } from '@/components/social/mosque-avatar'
import { shortMosqueName } from '../format'

/**
 * Stories row (concept-final `.stories`): a "Nearby" bubble that opens the map, then the
 * mosques — gold ring when they posted in the last 7 days, grey otherwise.
 */
export function StoriesRow({ mosques }: { mosques: StoryMosque[] }) {
  const t = useTranslations('feed.stories')
  return (
    <ul
      aria-label={t('label')}
      className="no-scrollbar flex gap-3.5 overflow-x-auto px-4 pb-3 pt-1 [scroll-padding-inline:16px]"
    >
      <li className="shrink-0">
        <Link
          href="/map"
          aria-label={t('nearbyLabel')}
          className="group flex w-[76px] flex-col items-center gap-1.5 rounded-[8px] focus-visible:outline-2 focus-visible:outline-ring"
        >
          {/* Same footprint as a fresh ring: 64 + 2 × (2.5 + 2). */}
          <span className="grid size-[73px] place-items-center rounded-full border border-dashed border-ink/35 transition-colors group-hover:border-ink">
            <span className="grid size-16 place-items-center rounded-full bg-ink text-on-ink">
              <MapPinIcon weight="fill" className="size-7" />
            </span>
          </span>
          <span className="w-full truncate text-center text-meta leading-[1.3] font-medium">
            {t('nearby')}
          </span>
        </Link>
      </li>
      {mosques.map((m) => (
        <li key={m.id} className="shrink-0">
          <Link
            href={`/mosques/${m.slug}`}
            aria-label={m.name}
            className="flex w-[76px] flex-col items-center gap-1.5 rounded-[8px] focus-visible:outline-2 focus-visible:outline-ring"
          >
            <span className="grid size-[73px] place-items-center">
              <MosqueAvatar name={m.name} size={64} ring={m.fresh ? 'fresh' : 'seen'} />
            </span>
            <span
              className={`w-full truncate text-center text-meta leading-[1.3] ${m.fresh ? '' : 'text-ink-2'}`}
            >
              {shortMosqueName(m.name)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Placeholder with the same geometry while the stories load. */
export function StoriesRowSkeleton() {
  return (
    <div aria-hidden="true" className="flex gap-3.5 overflow-hidden px-4 pb-3 pt-1">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex w-[76px] shrink-0 flex-col items-center gap-1.5">
          <span className="size-[73px] animate-pulse rounded-full bg-muted" />
          <span className="h-3 w-12 animate-pulse rounded-full bg-muted" />
        </div>
      ))}
    </div>
  )
}
