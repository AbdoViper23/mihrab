import { getTranslations } from 'next-intl/server'
import {
  ExternalLink,
  FileText,
  HardDrive,
  Headphones,
  Link2,
  PlayCircle,
  Send,
} from 'lucide-react'
import { getYouTubeEmbedUrl, type ResourceRow } from '@/core/lessons'
import { Badge } from '@/components/ui/badge'

export interface ResolvedResource {
  resource: ResourceRow
  resolvedUrl: string | null
}

function ProviderIcon({ provider, kind }: { provider: string | null; kind: ResourceRow['kind'] }) {
  if (kind === 'file') return <FileText className="size-4 shrink-0 text-primary" />
  switch (provider) {
    case 'youtube':
      return <PlayCircle className="size-4 shrink-0 text-primary" />
    case 'soundcloud':
      return <Headphones className="size-4 shrink-0 text-primary" />
    case 'drive':
      return <HardDrive className="size-4 shrink-0 text-primary" />
    case 'telegram':
      return <Send className="size-4 shrink-0 text-primary" />
    default:
      return <Link2 className="size-4 shrink-0 text-primary" />
  }
}

function providerKey(
  provider: string | null,
): 'youtube' | 'soundcloud' | 'drive' | 'telegram' | 'other' {
  if (
    provider === 'youtube' ||
    provider === 'soundcloud' ||
    provider === 'drive' ||
    provider === 'telegram'
  ) {
    return provider
  }
  return 'other'
}

export async function ResourceItem({ resource, resolvedUrl }: ResolvedResource) {
  const t = await getTranslations('lessons.resources')

  const youtubeEmbed =
    resource.kind === 'recording' && resolvedUrl ? getYouTubeEmbedUrl(resolvedUrl) : null

  if (youtubeEmbed) {
    return (
      <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-medium text-foreground">
            <PlayCircle className="size-4 shrink-0 text-primary" />
            <span>{resource.title}</span>
          </div>
          <Badge variant="secondary">{t('providers.youtube')}</Badge>
        </div>
        <div className="relative aspect-video w-full overflow-hidden rounded-md bg-stone-900">
          <iframe
            src={youtubeEmbed}
            title={resource.title}
            className="absolute inset-0 size-full border-0"
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      </div>
    )
  }

  if (!resolvedUrl) {
    return null
  }

  const badgeText =
    resource.kind === 'file' ? t('file') : t(`providers.${providerKey(resource.provider)}`)
  const actionLabel = resource.kind === 'file' ? t('downloadFile') : t('openLink')

  return (
    <a
      href={resolvedUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm transition-colors hover:border-primary/40 hover:bg-secondary/40"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <ProviderIcon provider={resource.provider} kind={resource.kind} />
        <div className="flex min-w-0 flex-col gap-0.5 text-start">
          <span className="truncate font-medium text-foreground">{resource.title}</span>
          <span className="text-xs text-muted-foreground">{badgeText}</span>
        </div>
      </div>
      <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary">
        <span>{actionLabel}</span>
        <ExternalLink className="size-3.5" />
      </span>
    </a>
  )
}
