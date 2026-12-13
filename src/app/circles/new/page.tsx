import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/ssr'
import { createClient, isSupabaseConfigured, getSessionUser } from '@/lib/supabase/server'
import { getManagedMosques } from '@/core/mosques'
import { PageHeader } from '@/components/shell/page-header'
import { EmptyState } from '@/components/social/empty-state'
import { NewCircleForm } from '@/features/circles/components/new-circle-form'

export default async function NewCirclePage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>
}) {
  const t = await getTranslations('circles')

  if (!isSupabaseConfigured()) {
    return (
      <>
        <PageHeader back="/circles" title={t('new.title')} />
        <EmptyState
          icon={WarningCircleIcon}
          title={t('notConfigured.title')}
          body={t('notConfigured.description')}
        />
      </>
    )
  }

  const [user, { type }] = await Promise.all([getSessionUser(), searchParams])

  if (!user) {
    redirect('/login?next=/circles/new')
  }

  const supabase = await createClient()
  const managed = await getManagedMosques(supabase, user.id)
  const mosqueOptions = managed.map((item) => ({
    id: item.mosque.id,
    name: item.mosque.name,
  }))

  const initialType = type === 'learning' || type === 'friends' ? type : null

  return (
    <>
      <PageHeader back="/circles" title={t('new.title')} />
      <NewCircleForm managedMosques={mosqueOptions} initialType={initialType} />
    </>
  )
}
