import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { getMosqueById, isMosqueAdmin } from '@/core/mosques'
import { NewLessonCard } from '@/features/lessons/components/new-lesson-card'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

interface NewLessonPageProps {
  params: Promise<{ id: string }>
}

export default async function NewLessonPage({ params }: NewLessonPageProps) {
  const { id } = await params
  const t = await getTranslations('lessons')

  if (!isSupabaseConfigured()) {
    return (
      <section className="mx-auto flex w-full max-w-2xl flex-col gap-4 py-8">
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
  const admin = await isMosqueAdmin(supabase, id)
  if (!admin) {
    notFound()
  }

  const mosque = await getMosqueById(supabase, id)
  if (!mosque) {
    notFound()
  }

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col gap-6 py-4">
      <NewLessonCard mosqueId={mosque.id} mosqueName={mosque.name} mosqueSlug={mosque.slug} />
    </section>
  )
}
