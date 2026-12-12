import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { Building2, ExternalLink, MapPin, Plus } from 'lucide-react'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { getManagedMosques } from '@/core/mosques'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default async function ManagePage() {
  const t = await getTranslations('mosques')

  if (!isSupabaseConfigured()) {
    return (
      <section className="mx-auto flex w-full max-w-3xl flex-col gap-4 py-8">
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
    redirect('/login?next=/manage')
  }

  const items = await getManagedMosques(supabase, user.id)

  return (
    <section className="mx-auto flex w-full max-w-4xl flex-col gap-6 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-start">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {t('manage.hubTitle')}
          </h1>
          <p className="text-sm text-muted-foreground">{t('manage.hubSubtitle')}</p>
        </div>

        <Button asChild size="sm">
          <Link href="/manage/mosques/new">
            <Plus className="size-4" />
            <span>{t('manage.createNew')}</span>
          </Link>
        </Button>
      </div>

      {items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-start gap-3 py-8 text-start">
            <p className="text-sm text-muted-foreground">{t('manage.hubEmpty')}</p>
            <Button asChild size="sm">
              <Link href="/manage/mosques/new">
                <Plus className="size-4" />
                <span>{t('manage.createNew')}</span>
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {items.map(({ mosque, role }) => (
            <Card key={mosque.id}>
              <CardHeader className="gap-2 pb-3 text-start">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant={role === 'owner' ? 'default' : 'secondary'}>
                    {t(`manage.role.${role}`)}
                  </Badge>
                  <Badge variant="outline">{t(`status.${mosque.status}`)}</Badge>
                </div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Building2 className="size-4 shrink-0 text-primary" />
                  <span>{mosque.name}</span>
                </CardTitle>
                {(mosque.city || mosque.address) && (
                  <CardDescription className="flex items-center gap-1">
                    <MapPin className="size-3.5 shrink-0" />
                    <span>{[mosque.address, mosque.city].filter(Boolean).join(' · ')}</span>
                  </CardDescription>
                )}
              </CardHeader>
              <CardContent className="flex flex-wrap items-center gap-2 pt-0">
                <Button asChild size="sm">
                  <Link href={`/manage/mosques/${mosque.id}`}>{t('manage.openDashboard')}</Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link href={`/mosques/${mosque.slug}`}>
                    <ExternalLink className="size-3.5" />
                    <span>{t('manage.viewPublic')}</span>
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </section>
  )
}
