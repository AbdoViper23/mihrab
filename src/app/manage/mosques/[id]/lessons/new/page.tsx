import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { PlugsIcon } from '@phosphor-icons/react/dist/ssr'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { getMosqueById, isMosqueAdmin } from '@/core/mosques'
import { PageHeader } from '@/components/shell/page-header'
import { EmptyState } from '@/components/social/empty-state'
import { NewLessonCard } from '@/features/lessons/components/new-lesson-card'

interface NewLessonPageProps {
  params: Promise<{ id: string }>
}

export default async function NewLessonPage({ params }: NewLessonPageProps) {
  const [{ id }, t] = await Promise.all([params, getTranslations('lessons')])

  if (!isSupabaseConfigured()) {
    return (
      <>
        <PageHeader back="/manage" title={t('manage.addSeries')} />
        <EmptyState icon={PlugsIcon} title={t('notConfigured.title')} body={t('notConfigured.description')} />
      </>
    )
  }

  const supabase = await createClient()
  const [admin, mosque] = await Promise.all([isMosqueAdmin(supabase, id), getMosqueById(supabase, id)])
  if (!admin || !mosque) {
    notFound()
  }

  return (
    <>
      <PageHeader back={`/manage/mosques/${mosque.id}`} title={t('manage.addSeries')} />
      <div className="mx-auto w-full max-w-[630px] px-4 pb-6 pt-4 md:pt-6">
        <NewLessonCard mosqueId={mosque.id} mosqueName={mosque.name} mosqueSlug={mosque.slug} />
      </div>
    </>
  )
}
