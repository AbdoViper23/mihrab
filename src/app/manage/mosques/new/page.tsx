import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { PlugsIcon } from '@phosphor-icons/react/dist/ssr'
import { isSupabaseConfigured, getSessionUser } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shell/page-header'
import { EmptyState } from '@/components/social/empty-state'
import { CreateMosqueForm } from '@/features/mosques/components/create-mosque-form'

export default async function NewMosquePage() {
  const t = await getTranslations('mosques')

  if (!isSupabaseConfigured()) {
    return (
      <>
        <PageHeader back="/manage" title={t('create.title')} />
        <EmptyState icon={PlugsIcon} title={t('notConfigured.title')} body={t('notConfigured.description')} />
      </>
    )
  }

  const user = await getSessionUser()

  if (!user) {
    redirect('/login?next=/manage/mosques/new')
  }

  return (
    <>
      <PageHeader back="/manage" title={t('create.title')} />
      <div className="mx-auto w-full max-w-[630px] px-4 pb-6 pt-1 md:pt-3">
        <CreateMosqueForm />
      </div>
    </>
  )
}
