import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { PlugsIcon, WarningCircleIcon } from '@phosphor-icons/react/dist/ssr'
import { createClient, isSupabaseConfigured, getSessionUser } from '@/lib/supabase/server'
import { getMosqueBySlug } from '@/core/mosques'
import { PageHeader } from '@/components/shell/page-header'
import { EmptyState } from '@/components/social/empty-state'
import { MosqueAvatar } from '@/components/social/mosque-avatar'
import { Button } from '@/components/ui/button'
import { ClaimMosqueForm } from '@/features/mosques/components/claim-mosque-form'

interface ClaimMosquePageProps {
  params: Promise<{ slug: string }>
}

export default async function ClaimMosquePage({ params }: ClaimMosquePageProps) {
  const [{ slug }, t] = await Promise.all([params, getTranslations('mosques')])

  if (!isSupabaseConfigured()) {
    return (
      <>
        <PageHeader back={`/mosques/${slug}`} title={t('claim.submit')} />
        <EmptyState icon={PlugsIcon} title={t('notConfigured.title')} body={t('notConfigured.description')} />
      </>
    )
  }

  const [supabase, user] = await Promise.all([createClient(), getSessionUser()])

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/mosques/${slug}/claim`)}`)
  }

  const mosque = await getMosqueBySlug(supabase, slug)
  if (!mosque) {
    notFound()
  }

  return (
    <>
      <PageHeader back={`/mosques/${mosque.slug}`} title={t('claim.submit')} />
      <div className="mx-auto w-full max-w-[630px] px-4 pb-6 pt-6">
        <div className="flex flex-col items-center pb-2 text-center">
          <MosqueAvatar name={mosque.name} size={72} />
          <p className="mt-2 text-heading font-semibold text-ink">
            <bdi>{mosque.name}</bdi>
          </p>
          {mosque.city && <p className="text-meta text-ink-2">{mosque.city}</p>}
        </div>

        {mosque.status !== 'unclaimed' ? (
          <EmptyState
            icon={WarningCircleIcon}
            title={t('claim.alreadyClaimedTitle')}
            body={t('claim.alreadyClaimedDescription')}
            action={
              <Button asChild variant="secondary">
                <Link href={`/mosques/${mosque.slug}`}>{t('claim.backToMosque')}</Link>
              </Button>
            }
          />
        ) : (
          <ClaimMosqueForm mosqueId={mosque.id} mosqueName={mosque.name} mosqueSlug={mosque.slug} />
        )}
      </div>
    </>
  )
}
