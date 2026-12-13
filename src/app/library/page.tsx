import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import {
  ArrowSquareOutIcon,
  FileTextIcon,
  FilmStripIcon,
  LinkSimpleIcon,
  PlayIcon,
  PlugsIcon,
} from '@phosphor-icons/react/dist/ssr'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { listLibraryMosques, searchLibrary, type LessonTopic } from '@/core/library'
import { LESSON_TOPICS } from '@/core/schemas/lessons'
import { isUuid } from '@/core/mosques'
import { PageHeader } from '@/components/shell/page-header'
import { EmptyState } from '@/components/social/empty-state'
import { MediaThumb } from '@/components/social/media-thumb'
import { Button } from '@/components/ui/button'
import { LibraryFilters } from '@/features/library/components/library-filters'

interface LibraryPageProps {
  searchParams: Promise<{
    q?: string
    topic?: string
    mosqueId?: string
    teacher?: string
  }>
}

function isLessonTopic(value: string | undefined): value is LessonTopic {
  return Boolean(value && (LESSON_TOPICS as readonly string[]).includes(value))
}

export default async function LibraryPage({ searchParams }: LibraryPageProps) {
  const [params, t, tLessons] = await Promise.all([
    searchParams,
    getTranslations('library'),
    getTranslations('lessons'),
  ])

  const q = params.q?.trim() ?? ''
  const topic = isLessonTopic(params.topic) ? params.topic : undefined
  const mosqueId = params.mosqueId && isUuid(params.mosqueId) ? params.mosqueId : undefined
  const teacher = params.teacher?.trim() ?? ''

  if (!isSupabaseConfigured()) {
    return (
      <>
        <PageHeader back title={t('title')} />
        <EmptyState icon={PlugsIcon} title={t('notConfigured.title')} body={t('notConfigured.description')} />
      </>
    )
  }

  const supabase = await createClient()
  const [items, mosques] = await Promise.all([
    searchLibrary(supabase, { q, topic, mosqueId, teacher }),
    listLibraryMosques(supabase),
  ])

  const recordings = items.filter((item) => item.kind === 'recording')
  const others = items.filter((item) => item.kind !== 'recording' && item.public_url)
  const filtered = Boolean(q || topic || mosqueId || teacher)

  return (
    <>
      <PageHeader back title={t('title')} />
      <div className="mx-auto w-full max-w-[935px] pt-3 md:pt-5">
        <p className="px-4 pb-3 text-small text-ink-2">{t('subtitle')}</p>

        <LibraryFilters
          // Remount when the URL changes so the inputs show the applied filters.
          key={`${q}|${topic ?? ''}|${mosqueId ?? ''}|${teacher}`}
          mosques={mosques}
          initialQ={q}
          initialTopic={topic ?? ''}
          initialMosqueId={mosqueId ?? ''}
          initialTeacher={teacher}
        />

        {items.length === 0 ? (
          <EmptyState
            icon={FilmStripIcon}
            title={t('empty')}
            body={t('emptyHint')}
            action={
              <Button asChild variant="secondary">
                <Link href={filtered ? '/library' : '/explore'}>
                  {filtered ? t('filters.clear') : t('explore')}
                </Link>
              </Button>
            }
          />
        ) : (
          <>
            {recordings.length > 0 && (
              <section aria-labelledby="lib-recordings" className="pt-4">
                <div className="flex items-baseline justify-between px-4 pb-3">
                  <h2 id="lib-recordings" className="text-heading font-semibold text-ink">
                    {t('recordings')}
                  </h2>
                  <span className="text-small text-ink-2">{t('count', { count: recordings.length })}</span>
                </div>
                <ul className="grid grid-cols-2 gap-x-3 gap-y-5 px-4 md:grid-cols-4 md:gap-x-4">
                  {recordings.map((item) => (
                    <li key={item.id} className="min-w-0">
                      <Link href={`/lessons/${item.series_id}?r=${item.id}`} className="group block">
                        <span className="relative block overflow-hidden rounded-[8px]">
                          <MediaThumb
                            url={item.public_url}
                            alt=""
                            sizes="(min-width: 768px) 220px, 50vw"
                            className="transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                          <span
                            aria-hidden="true"
                            className="absolute inset-0 m-auto grid size-9 place-items-center rounded-full bg-[rgb(16_22_36/0.42)] text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.28)] backdrop-blur-md"
                          >
                            <PlayIcon weight="fill" className="size-4" />
                          </span>
                        </span>
                        <p className="mt-2 text-meta text-ink-2">{tLessons(`topics.${item.topic}`)}</p>
                        <h3 className="mt-0.5 line-clamp-2 text-name font-semibold leading-snug text-ink group-hover:underline group-hover:underline-offset-2 rtl:leading-normal">
                          <bdi>{item.title}</bdi>
                        </h3>
                        <p className="mt-0.5 truncate text-meta text-ink-2">
                          <bdi>{item.mosque_name}</bdi>
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {others.length > 0 && (
              <section aria-labelledby="lib-files" className="pt-7">
                <h2 id="lib-files" className="px-4 pb-1 text-heading font-semibold text-ink">
                  {t('filesAndLinks')}
                </h2>
                <ul className="px-4">
                  {others.map((item) => {
                    const Icon = item.kind === 'file' ? FileTextIcon : LinkSimpleIcon
                    return (
                      <li key={item.id} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
                        <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-[8px] bg-fill text-ink">
                          <Icon className="size-[22px]" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <a
                            href={item.public_url ?? undefined}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block truncate text-name font-semibold text-ink hover:underline"
                          >
                            <bdi>{item.title}</bdi>
                          </a>
                          <Link
                            href={`/lessons/${item.series_id}`}
                            className="block truncate text-meta text-ink-2 hover:text-ink"
                          >
                            <bdi>{item.series_title}</bdi> · <bdi>{item.mosque_name}</bdi>
                          </Link>
                        </span>
                        <a
                          href={item.public_url ?? undefined}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={item.kind === 'file' ? t('actions.openFile') : t('actions.openLink')}
                          className="grid size-10 shrink-0 place-items-center rounded-full text-ink-2 hover:bg-black/5 hover:text-ink"
                        >
                          <ArrowSquareOutIcon className="size-5" />
                        </a>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </>
  )
}
