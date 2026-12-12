import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { CreateMosqueForm } from '@/features/mosques/components/create-mosque-form'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default async function NewMosquePage() {
  const t = await getTranslations('mosques')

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
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login?next=/manage/mosques/new')
  }

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col gap-6 py-4">
      <CreateMosqueForm />
    </section>
  )
}
