import Link from 'next/link'
import { getLocale, getTranslations } from 'next-intl/server'
import {
  BookOpen,
  Calendar,
  ExternalLink,
  FileText,
  Link2,
  MapPin,
  PlayCircle,
  User,
} from 'lucide-react'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { listLibraryMosques, searchLibrary, type LessonTopic } from '@/core/library'
import { LESSON_TOPICS } from '@/core/schemas/lessons'
import { isUuid } from '@/core/mosques'
import { LibraryFilters } from '@/features/library/components/library-filters'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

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
  const params = await searchParams
  const locale = await getLocale()
  const t = await getTranslations('library')
  const tLessons = await getTranslations('lessons')

  const q = params.q?.trim() ?? ''
  const topic = isLessonTopic(params.topic) ? params.topic : undefined
  const mosqueId = params.mosqueId && isUuid(params.mosqueId) ? params.mosqueId : undefined
  const teacher = params.teacher?.trim() ?? ''

  if (!isSupabaseConfigured()) {
    return (
      <section className="mx-auto flex w-full max-w-4xl flex-col gap-4 py-8">
        <Card>
          <CardHeader className="text-start">
            <CardTitle>{t('notConfigured.title')}</CardTitle>
            <CardDescription>{t('notConfigured.description')}</CardDescription>
          </CardHeader>
        </Card>
      </section>
    )
  }

  const supabase = await createClient()
  const [items, mosques] = await Promise.all([
    searchLibrary(supabase, { q, topic, mosqueId, teacher }),
    listLibraryMosques(supabase),
  ])

  return (
    <section className="mx-auto flex w-full max-w-4xl flex-col gap-6 py-4">
      <div className="flex flex-col gap-1 text-start">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {t('title')}
        </h1>
        <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
      </div>

      <LibraryFilters
        mosques={mosques}
        initialQ={q}
        initialTopic={topic ?? ''}
        initialMosqueId={mosqueId ?? ''}
        initialTeacher={teacher}
      />

      {items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col gap-1 py-10 text-start">
            <p className="font-medium text-foreground">{t('empty')}</p>
            <p className="text-sm text-muted-foreground">{t('emptyHint')}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {items.map((item) => {
            const Icon =
              item.kind === 'recording'
                ? PlayCircle
                : item.kind === 'file'
                  ? FileText
                  : Link2
            const actionLabel =
              item.kind === 'recording'
                ? t('actions.play')
                : item.kind === 'file'
                  ? t('actions.openFile')
                  : t('actions.openLink')

            const formattedDate = new Intl.DateTimeFormat(locale, {
              dateStyle: 'medium',
            }).format(new Date(item.created_at))

            return (
              <Card key={item.id}>
                <CardHeader className="gap-3 pb-3 text-start">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="default">{tLessons(`topics.${item.topic}`)}</Badge>
                        <Badge variant="secondary">{tLessons(`resources.${item.kind}`)}</Badge>
                        {item.provider && (
                          <Badge variant="outline">
                            {tLessons(`resources.providers.${item.provider}`)}
                          </Badge>
                        )}
                      </div>

                      <CardTitle className="flex items-center gap-2 text-base">
                        <Icon className="size-4 shrink-0 text-primary" />
                        <span>{item.title}</span>
                      </CardTitle>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <Link
                          href={`/lessons/${item.series_id}`}
                          className="inline-flex items-center gap-1 font-medium text-foreground hover:text-primary hover:underline"
                        >
                          <BookOpen className="size-3.5 text-primary" />
                          <span>{item.series_title}</span>
                        </Link>
                        {item.teacher_name && (
                          <span className="inline-flex items-center gap-1">
                            <User className="size-3.5" />
                            <span>{item.teacher_name}</span>
                          </span>
                        )}
                        <Link
                          href={`/mosques/${item.mosque_slug}`}
                          className="inline-flex items-center gap-1 text-primary hover:underline"
                        >
                          <MapPin className="size-3.5" />
                          <span>{item.mosque_name}</span>
                        </Link>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="size-3.5" />
                          <span>{formattedDate}</span>
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {item.public_url && (
                        <Button asChild size="sm">
                          <a
                            href={item.public_url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <ExternalLink className="size-3.5" />
                            <span>{actionLabel}</span>
                          </a>
                        </Button>
                      )}
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/lessons/${item.series_id}`}>{t('actions.viewSeries')}</Link>
                      </Button>
                    </div>
                  </div>
                </CardHeader>
              </Card>
            )
          })}
        </div>
      )}
    </section>
  )
}
