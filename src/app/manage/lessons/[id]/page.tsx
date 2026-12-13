import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { ArrowSquareOutIcon, PlugsIcon } from '@phosphor-icons/react/dist/ssr'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { getLessonFilePublicUrl, getSeries } from '@/core/lessons'
import { isMosqueAdmin, isUuid } from '@/core/mosques'
import { PageHeader, headerIconButton } from '@/components/shell/page-header'
import { EmptyState } from '@/components/social/empty-state'
import {
  LessonSessionsManager,
  type ManagedSession,
} from '@/features/lessons/components/lesson-sessions-manager'

interface ManageLessonPageProps {
  params: Promise<{ id: string }>
}

export default async function ManageLessonPage({ params }: ManageLessonPageProps) {
  const [{ id }, t] = await Promise.all([params, getTranslations('lessons')])

  if (!isSupabaseConfigured()) {
    return (
      <>
        <PageHeader back="/manage" title={t('manage.manageSessions')} />
        <EmptyState icon={PlugsIcon} title={t('notConfigured.title')} body={t('notConfigured.description')} />
      </>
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
    <>
      <PageHeader
        back={`/manage/mosques/${mosque.id}`}
        title={t('manage.manageSessions')}
        end={
          <Link href={`/lessons/${series.id}`} aria-label={t('manage.viewPublic')} className={headerIconButton}>
            <ArrowSquareOutIcon />
          </Link>
        }
      />
      <div className="mx-auto w-full max-w-[760px] px-4 pb-6 pt-4 md:pt-6">
        <div className="border-b border-line pb-4">
          <p className="text-meta text-ink-2">
            {t(`topics.${series.topic}`)} · <bdi>{mosque.name}</bdi>
          </p>
          <h2 className="mt-0.5 text-title font-semibold leading-tight text-ink [overflow-wrap:anywhere]">
            <bdi>{series.title}</bdi>
          </h2>
          {series.teacher_name && (
            <p className="mt-1 text-small text-ink-2">
              <bdi>{t('teacherBy', { teacher: series.teacher_name })}</bdi>
            </p>
          )}
        </div>

        <div className="pt-4">
          <LessonSessionsManager mosqueId={mosque.id} seriesId={series.id} sessions={managedSessions} />
        </div>
      </div>
    </>
  )
}
