import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { ArrowSquareOutIcon, PlugsIcon } from '@phosphor-icons/react/dist/ssr'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import {
  getMosqueAdmins,
  getMosqueById,
  isMosqueAdmin,
  isMosqueOwner,
} from '@/core/mosques'
import { listMosqueSeries } from '@/core/lessons'
import { listMosquePosts } from '@/core/posts'
import { PageHeader, headerIconButton } from '@/components/shell/page-header'
import { EmptyState } from '@/components/social/empty-state'
import { MosqueAvatar } from '@/components/social/mosque-avatar'
import { VerifiedSeal } from '@/components/social/verified-seal'
import { ManageMosqueTabs } from '@/features/mosques/components/manage-mosque-tabs'

interface ManageMosquePageProps {
  params: Promise<{ id: string }>
}

export default async function ManageMosquePage({ params }: ManageMosquePageProps) {
  const [{ id }, t] = await Promise.all([params, getTranslations('mosques')])

  if (!isSupabaseConfigured()) {
    return (
      <>
        <PageHeader back="/manage" title={t('manage.hubTitle')} />
        <EmptyState icon={PlugsIcon} title={t('notConfigured.title')} body={t('notConfigured.description')} />
      </>
    )
  }

  const supabase = await createClient()
  // The admin check and the row don't depend on each other; RLS guards the rest.
  const [admin, mosque] = await Promise.all([isMosqueAdmin(supabase, id), getMosqueById(supabase, id)])
  if (!admin || !mosque) {
    notFound()
  }

  const [seriesList, posts, owner] = await Promise.all([
    listMosqueSeries(supabase, mosque.id),
    listMosquePosts(supabase, mosque.id),
    isMosqueOwner(supabase, mosque.id),
  ])

  const admins = owner ? await getMosqueAdmins(supabase, mosque.id) : []

  return (
    <>
      <PageHeader
        back="/manage"
        title={mosque.name}
        end={
          <Link href={`/mosques/${mosque.slug}`} aria-label={t('manage.viewPublic')} className={headerIconButton}>
            <ArrowSquareOutIcon />
          </Link>
        }
      />
      <div className="mx-auto w-full max-w-[760px] pt-4 md:pt-6">
        <div className="flex items-center gap-3.5 px-4 pb-4">
          <MosqueAvatar name={mosque.name} size={56} />
          <div className="min-w-0 flex-1">
            <h2 className="flex items-center gap-1.5 text-heading font-semibold text-ink">
              <bdi className="min-w-0 [overflow-wrap:anywhere]">{mosque.name}</bdi>
              {mosque.status === 'verified' && <VerifiedSeal className="size-4" />}
            </h2>
            <p className="text-meta text-ink-2">
              {[t(`manage.role.${owner ? 'owner' : 'admin'}`), t(`status.${mosque.status}`)].join(' · ')}
            </p>
            {(mosque.address || mosque.city) && (
              <p className="truncate text-meta text-ink-2">
                <bdi>{[mosque.address, mosque.city].filter(Boolean).join(' · ')}</bdi>
              </p>
            )}
          </div>
        </div>

        <ManageMosqueTabs
          mosque={mosque}
          seriesList={seriesList}
          posts={posts}
          admins={admins}
          isOwner={owner}
        />
      </div>
    </>
  )
}
