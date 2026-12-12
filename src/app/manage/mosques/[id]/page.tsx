import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { ExternalLink, MapPin } from 'lucide-react'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import {
  getMosqueAdmins,
  getMosqueById,
  isMosqueAdmin,
  isMosqueOwner,
} from '@/core/mosques'
import { listMosqueSeries } from '@/core/lessons'
import { listMosquePosts } from '@/core/posts'
import { ManageMosqueTabs } from '@/features/mosques/components/manage-mosque-tabs'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

interface ManageMosquePageProps {
  params: Promise<{ id: string }>
}

export default async function ManageMosquePage({ params }: ManageMosquePageProps) {
  const { id } = await params
  const t = await getTranslations('mosques')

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

  const supabase = await createClient()
  const admin = await isMosqueAdmin(supabase, id)
  if (!admin) {
    notFound()
  }

  const mosque = await getMosqueById(supabase, id)
  if (!mosque) {
    notFound()
  }

  const [seriesList, posts, owner] = await Promise.all([
    listMosqueSeries(supabase, mosque.id),
    listMosquePosts(supabase, mosque.id),
    isMosqueOwner(supabase, mosque.id),
  ])

  const admins = owner ? await getMosqueAdmins(supabase, mosque.id) : []

  return (
    <section className="mx-auto flex w-full max-w-4xl flex-col gap-6 py-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 text-start">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{t(`status.${mosque.status}`)}</Badge>
            <Badge variant="outline">
              {t(`manage.role.${owner ? 'owner' : 'admin'}`)}
            </Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {mosque.name}
          </h1>
          {(mosque.address || mosque.city) && (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <MapPin className="size-4 shrink-0 text-primary" />
              <span>{[mosque.address, mosque.city].filter(Boolean).join(' · ')}</span>
            </p>
          )}
        </div>

        <Button asChild variant="outline" size="sm">
          <Link href={`/mosques/${mosque.slug}`}>
            <ExternalLink className="size-4" />
            <span>{t('manage.viewPublic')}</span>
          </Link>
        </Button>
      </div>

      <ManageMosqueTabs
        mosque={mosque}
        seriesList={seriesList}
        posts={posts}
        admins={admins}
        isOwner={owner}
      />
    </section>
  )
}
