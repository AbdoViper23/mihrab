import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { getLessonFilePublicUrl, getSeries } from '@/core/lessons'
import { isMosqueAdmin, isUuid } from '@/core/mosques'
import {
  LessonSessionsManager,
  type ManagedSession,
} from '@/features/lessons/components/lesson-sessions-manager'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

interface ManageLessonPageProps {
  params: Promise<{ id: string }>
}

export default async function ManageLessonPage({ params }: ManageLessonPageProps) {
  const { id } = await params
  const t = await getTranslations('lessons')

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

  if (!isUuid(id)) {
    notFound()
  }

  const supabase = await createClient()
  const detail = await getSeries(supabase, id)
  if (!detail) {
    notFound()
  }

  const admin = await isMosqueAdmin(supabase, detail.mosque.id)
  if (!admin) {
    notFound()
  }

  const { series, mosque, sessions } = detail

  const managedSessions: ManagedSession[] = sessions.map((session) => ({
    ...session,
    resources: session.resources.map((resource) => ({
      ...resource,
      resolvedUrl: resource.storage_path
        ? getLessonFilePublicUrl(supabase, resource.storage_path)
        : resource.url,
    })),
  }))

  return (
    <section className="mx-auto flex w-full max-w-4xl flex-col gap-6 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href={`/manage/mosques/${mosque.id}`}>
            <ArrowLeft className="size-4 rtl:rotate-180" />
            <span>{t('manage.backToMosque')}</span>
          </Link>
        </Button>

        <Button asChild variant="outline" size="sm">
          <Link href={`/lessons/${series.id}`}>
            <ExternalLink className="size-4" />
            <span>{t('manage.viewPublic')}</span>
          </Link>
        </Button>
      </div>

      <div className="flex flex-col gap-1.5 text-start">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="default">{t(`topics.${series.topic}`)}</Badge>
          <Badge variant="secondary">{mosque.name}</Badge>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {series.title}
        </h1>
        {series.teacher_name && (
          <p className="text-sm text-muted-foreground">
            {t('teacherBy', { teacher: series.teacher_name })}
          </p>
        )}
      </div>

      <LessonSessionsManager
        mosqueId={mosque.id}
        seriesId={series.id}
        sessions={managedSessions}
      />
    </section>
  )
}
