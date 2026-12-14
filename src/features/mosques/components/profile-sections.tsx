import type { ReactNode } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { CaretRightIcon, PlayCircleIcon, PlayIcon, UsersThreeIcon } from '@phosphor-icons/react/dist/ssr'
import type { CircleRow } from '@/core/mosques'
import { MosqueAvatar } from '@/components/social/mosque-avatar'
import { VerifiedSeal } from '@/components/social/verified-seal'
import { MediaThumb } from '@/components/social/media-thumb'
import { SaveButton } from '@/features/saved/save-button'
import { ShareButton } from '@/features/share/share-button'
import { AddToCalendarButton } from '@/features/calendar/add-to-calendar-button'
import { cn } from '@/lib/utils'
import type { TimetableRow } from '../profile'

/** Section heading row (concept `.sec-h`): title at start, an aside/action at end. */
export function SectionHeader({ title, aside }: { title: string; aside?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 px-4 pb-2 pt-5">
      <h2 className="text-heading font-semibold text-ink">{title}</h2>
      {aside}
    </div>
  )
}

/** "This week" as a timetable: day · time · title / teacher (concept D `.tt`). */
export function Timetable({ rows }: { rows: TimetableRow[] }) {
  return (
    <ol className="px-4 pb-2">
      {rows.map((row) => (
        <li key={row.key} className="border-b border-line last:border-b-0">
          <Link
            href={`/lessons/${row.seriesId}`}
            className="grid grid-cols-[3.4em_3.6em_minmax(0,1fr)] items-baseline gap-x-3 py-3 transition-opacity hover:opacity-70 rtl:grid-cols-[4.6em_4.8em_minmax(0,1fr)]"
          >
            <span className="text-meta font-semibold text-ink">{row.day}</span>
            <span className="text-meta tabular-nums text-ink-2">{row.time}</span>
            <span className="min-w-0">
              <span className="block text-name font-semibold leading-snug text-ink [overflow-wrap:anywhere] rtl:leading-normal">
                <bdi>{row.title}</bdi>
              </span>
              {row.teacher && (
                <bdi className="mt-0.5 block text-meta text-ink-2">{row.teacher}</bdi>
              )}
            </span>
          </Link>
        </li>
      ))}
    </ol>
  )
}

export interface ProfilePostItem {
  kind: 'recording' | 'event' | 'announcement'
  id: string
  createdAt: string
  title: string
  body: string | null
  /** recording: lesson page with the recording selected; posts: their anchor. */
  href: string
  topicLabel?: string
  teacher?: string | null
  mediaUrl?: string | null
  /** Events: pre-formatted date tile + when line, and the .ics text. */
  event?: { month: string; day: string; weekday: string; when: string; ics: string }
}

interface ProfilePostProps {
  item: ProfilePostItem
  mosque: { name: string; city: string | null; verified: boolean }
  ago: string
}

/** A post in the profile's Posts tab (concept D `.dp`): avatar column + text column. */
export function ProfilePost({ item, mosque, ago }: ProfilePostProps) {
  const t = useTranslations('mosques.profile')
  const saved = {
    key: `${item.kind}:${item.id}`,
    kind: item.kind,
    title: item.title,
    href: item.href,
    thumb: item.kind === 'recording' ? (item.mediaUrl ?? null) : null,
    mosqueName: mosque.name,
    savedAt: item.createdAt,
  }

  return (
    <article id={`post-${item.id}`} className="scroll-mt-28 border-b border-line px-4 pb-1 pt-3">
      <div className="grid grid-cols-[40px_minmax(0,1fr)] gap-x-3">
        <MosqueAvatar name={mosque.name} size={40} />
        <div className="min-w-0">
          <div className="flex min-h-[22px] items-center gap-1 text-name leading-tight">
            <span className="truncate font-semibold text-ink">{mosque.name}</span>
            {mosque.verified && <VerifiedSeal />}
            <span className="truncate text-meta text-ink-2">
              &nbsp;{[mosque.city, ago].filter(Boolean).join(' · ')}
            </span>
          </div>
          <p className="mt-px text-meta text-ink-2">
            {t(`kinds.${item.kind}`)}
            {item.topicLabel && (
              <>
                {' · '}
                <b className="font-medium text-ink">{item.topicLabel}</b>
              </>
            )}
          </p>
          <h3 className="mt-1 text-heading font-semibold leading-snug text-ink [overflow-wrap:anywhere] rtl:leading-normal">
            <bdi>{item.title}</bdi>
          </h3>

          {item.kind === 'recording' && (
            <>
              {item.body && (
                <p className="mt-1 text-body text-ink">
                  <bdi>{item.body}</bdi>
                </p>
              )}
              {item.teacher && (
                <p className="mt-1 text-meta text-ink-2">{t('withTeacher', { teacher: item.teacher })}</p>
              )}
              <Link
                href={item.href}
                aria-label={`${t('watch')}: ${item.title}`}
                className="mt-2.5 block overflow-hidden rounded-[8px] shadow-[inset_0_0_0_1px_var(--line)]"
              >
                <MediaThumb url={item.mediaUrl ?? null} alt="" play sizes="(min-width: 768px) 560px, 90vw" />
              </Link>
            </>
          )}

          {item.kind === 'event' && item.event && (
            <>
              <div className="mt-2.5 flex items-center gap-3">
                <div
                  aria-hidden="true"
                  className="grid size-[52px] shrink-0 place-content-center rounded-[8px] bg-ink text-center leading-[1.1] text-on-ink"
                >
                  <span className="text-meta font-medium text-on-ink/80">{item.event.month}</span>
                  <span className="mt-0.5 text-[20px] font-semibold">{item.event.day}</span>
                </div>
                <div className="min-w-0">
                  <div className="text-body font-medium text-ink">{item.event.weekday}</div>
                  <div className="text-meta text-ink-2">{item.event.when}</div>
                </div>
              </div>
              {item.body && (
                <p className="mt-2 whitespace-pre-line text-body text-ink">
                  <bdi>{item.body}</bdi>
                </p>
              )}
            </>
          )}

          {item.kind === 'announcement' && item.body && (
            <p className="mt-1 whitespace-pre-line text-body text-ink">
              <bdi>{item.body}</bdi>
            </p>
          )}

          <div className="-ms-[11px] mt-0.5 flex items-center">
            {item.kind === 'recording' && (
              <Link
                href={item.href}
                aria-label={t('watch')}
                className="grid size-11 place-items-center rounded-full text-ink transition-colors hover:bg-black/5 active:opacity-70"
              >
                <PlayCircleIcon className="size-6" />
              </Link>
            )}
            {item.kind === 'event' && item.event && (
              <AddToCalendarButton ics={item.event.ics} filename={item.title} />
            )}
            <ShareButton title={item.title} url={item.href} text={`${item.title} — ${mosque.name}`} />
            <SaveButton item={saved} />
          </div>
        </div>
      </div>
    </article>
  )
}

export interface RecordingTile {
  id: string
  title: string
  url: string | null
  href: string
}

/** Recordings as a 3-column grid of portrait tiles with the title over a scrim. */
export function RecordingGrid({ items }: { items: RecordingTile[] }) {
  const t = useTranslations('mosques.profile')
  return (
    <ul className="grid grid-cols-3 gap-0.5 pt-0.5 md:gap-1 md:px-4 md:pt-4">
      {items.map((item) => (
        <li key={item.id}>
          <Link
            href={item.href}
            aria-label={`${t('watch')}: ${item.title}`}
            className="group relative block overflow-hidden md:rounded-[4px]"
          >
            <MediaThumb
              url={item.url}
              alt=""
              aspect="3/4"
              sizes="(min-width: 768px) 300px, 33vw"
              className="transition-transform duration-300 group-hover:scale-[1.03]"
            />
            <span
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/75 via-black/30 to-transparent"
            />
            <PlayIcon
              weight="fill"
              aria-hidden="true"
              className="absolute end-2 top-2 size-4 text-white drop-shadow-[0_1px_2px_rgb(0_0_0/0.5)]"
            />
            <span className="absolute inset-x-0 bottom-0 line-clamp-3 px-2 pb-2 text-[12px] font-medium leading-snug text-white [overflow-wrap:anywhere] rtl:text-[13px] rtl:leading-normal">
              <bdi>{item.title}</bdi>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

export interface SeriesListItem {
  id: string
  title: string
  teacher: string | null
  topicLabel: string
  schedule: string
}

/** All lesson series as hairline rows. */
export function SeriesList({ items }: { items: SeriesListItem[] }) {
  return (
    <ul className="px-4 pb-4">
      {items.map((s) => (
        <li key={s.id} className="border-b border-line last:border-b-0">
          <Link
            href={`/lessons/${s.id}`}
            className="flex items-center gap-3 py-3 transition-opacity hover:opacity-70"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-meta text-ink-2">{s.topicLabel}</span>
              <span className="block text-name font-semibold leading-snug text-ink [overflow-wrap:anywhere] rtl:leading-normal">
                <bdi>{s.title}</bdi>
              </span>
              <span className="mt-0.5 block text-meta text-ink-2">
                {[s.teacher, s.schedule].filter(Boolean).join(' · ')}
              </span>
            </span>
            <CaretRightIcon aria-hidden="true" className="size-4 shrink-0 text-ink-2 rtl:-scale-x-100" />
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Listed circles as rows with a group avatar. */
export function CircleList({
  circles,
  typeLabel,
}: {
  circles: CircleRow[]
  typeLabel: (type: CircleRow['type']) => string
}) {
  return (
    <ul className="px-4 py-2">
      {circles.map((circle) => (
        <li key={circle.id} className="flex items-start gap-3 border-b border-line py-3 last:border-b-0">
          <span
            aria-hidden="true"
            className={cn(
              'grid size-11 shrink-0 place-items-center rounded-full text-ink',
              circle.type === 'learning' ? 'bg-tint' : 'bg-fill',
            )}
          >
            <UsersThreeIcon className="size-[22px]" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-name font-semibold leading-snug text-ink [overflow-wrap:anywhere]">
              <bdi>{circle.name}</bdi>
            </span>
            <span className="block text-meta text-ink-2">{typeLabel(circle.type)}</span>
            {circle.description && (
              <bdi className="mt-1 block text-small text-ink">{circle.description}</bdi>
            )}
          </span>
        </li>
      ))}
    </ul>
  )
}
