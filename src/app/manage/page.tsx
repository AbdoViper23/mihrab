import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { ArrowSquareOutIcon, BuildingsIcon, PlugsIcon, PlusIcon } from '@phosphor-icons/react/dist/ssr'
import { createClient, isSupabaseConfigured, getSessionUser } from '@/lib/supabase/server'
import { getManagedMosques } from '@/core/mosques'
import { PageHeader, headerIconButton } from '@/components/shell/page-header'
import { EmptyState } from '@/components/social/empty-state'
import { MosqueAvatar } from '@/components/social/mosque-avatar'
import { VerifiedSeal } from '@/components/social/verified-seal'
import { Button } from '@/components/ui/button'

export default async function ManagePage() {
  const t = await getTranslations('mosques')

  if (!isSupabaseConfigured()) {
    return (
      <>
        <PageHeader back title={t('manage.hubTitle')} />
        <EmptyState icon={PlugsIcon} title={t('notConfigured.title')} body={t('notConfigured.description')} />
      </>
    )
  }

  const [supabase, user] = await Promise.all([createClient(), getSessionUser()])

  if (!user) {
    redirect('/login?next=/manage')
  }

  const items = await getManagedMosques(supabase, user.id)

  return (
    <>
      <PageHeader
        back
        title={t('manage.hubTitle')}
        end={
          <Link href="/manage/mosques/new" aria-label={t('manage.createNew')} className={headerIconButton}>
            <PlusIcon />
          </Link>
        }
      />
      <div className="mx-auto w-full max-w-[630px] px-4 pt-3 md:pt-5">
        <p className="text-small text-ink-2">{t('manage.hubSubtitle')}</p>

        {items.length === 0 ? (
          <EmptyState
            icon={BuildingsIcon}
            title={t('manage.hubEmpty')}
            action={
              <Button asChild>
                <Link href="/manage/mosques/new">
                  <PlusIcon />
                  <span>{t('manage.createNew')}</span>
                </Link>
              </Button>
            }
          />
        ) : (
          <ul className="mt-2">
            {items.map(({ mosque, role }) => (
              <li key={mosque.id} className="flex items-center gap-3 border-b border-line py-3.5 last:border-b-0">
                <MosqueAvatar name={mosque.name} size={48} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1 text-name font-semibold text-ink">
                    <bdi className="truncate">{mosque.name}</bdi>
                    {mosque.status === 'verified' && <VerifiedSeal />}
                  </p>
                  <p className="truncate text-meta text-ink-2">
                    {[t(`manage.role.${role}`), t(`status.${mosque.status}`), mosque.city]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button asChild size="sm">
                    <Link href={`/manage/mosques/${mosque.id}`}>{t('manage.openDashboard')}</Link>
                  </Button>
                  <Button asChild size="icon-sm" variant="ghost">
                    <Link href={`/mosques/${mosque.slug}`} aria-label={t('manage.viewPublic')}>
                      <ArrowSquareOutIcon />
                    </Link>
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {items.length > 0 && (
          <Button asChild variant="secondary" className="mt-4 w-full">
            <Link href="/manage/mosques/new">
              <PlusIcon />
              <span>{t('manage.createNew')}</span>
            </Link>
          </Button>
        )}
      </div>
    </>
  )
}
