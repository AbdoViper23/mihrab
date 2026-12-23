import { useTranslations } from 'next-intl'
import {
  ArrowSquareOutIcon,
  FileTextIcon,
  GoogleDriveLogoIcon,
  HeadphonesIcon,
  LinkSimpleIcon,
  PaperPlaneTiltIcon,
} from '@phosphor-icons/react/dist/ssr'
import type { ResourceRow } from '@/core/lessons'
import { PlayRecordingButton } from './lesson-player'

export interface ListedResource extends ResourceRow {
  resolvedUrl: string | null
}

export interface ListedSession {
  id: string
  dateLabel: string
  title: string | null
  summary: string | null
  resources: ListedResource[]
}

type ProviderKey = 'youtube' | 'soundcloud' | 'drive' | 'telegram' | 'upload' | 'other'

function providerKey(provider: string | null): ProviderKey {
  return provider === 'youtube' ||
    provider === 'soundcloud' ||
    provider === 'drive' ||
    provider === 'telegram' ||
    provider === 'upload'
    ? provider
    : 'other'
}

function ResourceIcon({ resource }: { resource: ResourceRow }) {
  const cls = 'size-[22px]'
  if (resource.kind === 'file') return <FileTextIcon className={cls} />
  switch (resource.provider) {
    case 'soundcloud':
      return <HeadphonesIcon className={cls} />
    case 'drive':
      return <GoogleDriveLogoIcon className={cls} />
    case 'telegram':
      return <PaperPlaneTiltIcon className={`${cls} rtl:-scale-x-100`} />
    default:
      return <LinkSimpleIcon className={cls} />
  }
}

function ResourceRowItem({
  resource,
  seriesId,
  initialId,
}: {
  resource: ListedResource
  seriesId: string
  initialId: string | null
}) {
  const t = useTranslations('lessons.resources')
  const meta =
    resource.kind === 'file'
      ? t('file')
      : `${t(resource.kind)} · ${t(`providers.${providerKey(resource.provider)}`)}`

  if (resource.kind === 'recording' && resource.resolvedUrl) {
    return (
      <li className="flex items-center gap-3 py-2">
        <PlayRecordingButton
          seriesId={seriesId}
          initialId={initialId}
          recording={{ id: resource.id, title: resource.title, url: resource.resolvedUrl }}
        />
        <span className="min-w-0 flex-1">
          <bdi className="line-clamp-2 block text-name font-medium leading-snug text-ink">
            {resource.title}
          </bdi>
          <span className="block text-meta text-ink-2">{meta}</span>
        </span>
      </li>
    )
  }

  if (!resource.resolvedUrl) return null

  return (
    <li>
      <a
        href={resource.resolvedUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-3 py-2 transition-opacity hover:opacity-70"
      >
        <span
          aria-hidden="true"
          className="grid size-11 shrink-0 place-items-center rounded-[8px] bg-fill text-ink"
        >
          <ResourceIcon resource={resource} />
        </span>
        <span className="min-w-0 flex-1">
          <bdi className="block truncate text-name font-medium text-ink">{resource.title}</bdi>
          <span className="block text-meta text-ink-2">{meta}</span>
        </span>
        <ArrowSquareOutIcon aria-hidden="true" className="size-5 shrink-0 text-ink-2" />
      </a>
    </li>
  )
}

/** Resource rows (recordings play in the lesson player; files and links open). */
export function ResourceList({
  resources,
  seriesId,
  initialId,
}: {
  resources: ListedResource[]
  seriesId: string
  initialId: string | null
}) {
  return (
    <ul>
      {resources.map((r) => (
        <ResourceRowItem key={r.id} resource={r} seriesId={seriesId} initialId={initialId} />
      ))}
    </ul>
  )
}

/** Sessions, newest first, as a hairline timeline. */
export function SessionList({
  sessions,
  seriesId,
  initialId,
}: {
  sessions: ListedSession[]
  seriesId: string
  initialId: string | null
}) {
  return (
    <ol className="px-4">
      {sessions.map((session) => (
        <li key={session.id} className="border-b border-line py-3 last:border-b-0">
          <p className="text-meta text-ink-2">{session.dateLabel}</p>
          {session.title && (
            <h3 className="mt-0.5 text-name font-semibold leading-snug text-ink">
              <bdi>{session.title}</bdi>
            </h3>
          )}
          {session.summary && (
            <p className="mt-1 whitespace-pre-line text-small text-ink">
              <bdi>{session.summary}</bdi>
            </p>
          )}
          {session.resources.length > 0 && (
            <div className="mt-1">
              <ResourceList resources={session.resources} seriesId={seriesId} initialId={initialId} />
            </div>
          )}
        </li>
      ))}
    </ol>
  )
}
