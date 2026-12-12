import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { Building2, ExternalLink, Heart, MapPin, Plus } from 'lucide-react'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { getFollowedMosques, getManagedMosques } from '@/core/mosques'
import { MyCircles } from '@/features/circles/components/my-circles'
import { FollowMosqueButton } from '@/features/mosques/components/follow-mosque-button'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default async function MePage() {
  const tPages = await getTranslations('pages')
  const tMosques = await getTranslations('mosques')

  if (!isSupabaseConfigured()) {
    return (
      <section className="mx-auto flex w-full max-w-4xl flex-col gap-6 py-6">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">{tPages('me')}</h1>
        <Card>
          <CardHeader className="text-start">
            <CardTitle>{tMosques('notConfigured.title')}</CardTitle>
            <CardDescription>{tMosques('notConfigured.description')}</CardDescription>
          </CardHeader>
        </Card>
        <MyCircles />
      </section>
    )
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login?next=/me')
  }

  const [managedMosques, followedMosques] = await Promise.all([
    getManagedMosques(supabase, user.id),
    getFollowedMosques(supabase, user.id),
  ])

  return (
    <section className="mx-auto flex w-full max-w-4xl flex-col gap-6 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {tPages('me')}
        </h1>
        <Button asChild size="sm">
          <Link href="/manage/mosques/new">
            <Plus className="size-4" />
            <span>{tMosques('manage.createNew')}</span>
          </Link>
        </Button>
      </div>

      {/* My mosques (managed) */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3 text-start">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Building2 className="size-5 text-primary" />
            <span>{tMosques('me.myMosquesTitle')}</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {managedMosques.length === 0 ? (
            <div className="flex flex-col items-start gap-3 text-start">
              <p className="text-sm text-muted-foreground">{tMosques('me.myMosquesEmpty')}</p>
              <Button asChild variant="outline" size="sm">
                <Link href="/manage/mosques/new">
                  <Plus className="size-4" />
                  <span>{tMosques('manage.createNew')}</span>
                </Link>
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {managedMosques.map(({ mosque, role }) => (
                <div
                  key={mosque.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border px-4 py-3"
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-1 text-start">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-foreground">{mosque.name}</span>
                      <Badge variant={role === 'owner' ? 'default' : 'secondary'}>
                        {tMosques(`manage.role.${role}`)}
                      </Badge>
                    </div>
                    {mosque.city && (
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <MapPin className="size-3.5" />
                        <span>{mosque.city}</span>
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button asChild size="sm">
                      <Link href={`/manage/mosques/${mosque.id}`}>
                        {tMosques('manage.openDashboard')}
                      </Link>
                    </Button>
                    <Button asChild variant="ghost" size="sm">
                      <Link href={`/mosques/${mosque.slug}`}>
                        <ExternalLink className="size-3.5" />
                        <span>{tMosques('manage.viewPublic')}</span>
                      </Link>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Followed mosques */}
      <Card>
        <CardHeader className="pb-3 text-start">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Heart className="size-5 text-primary" />
            <span>{tMosques('me.followedTitle')}</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {followedMosques.length === 0 ? (
            <p className="text-sm text-muted-foreground">{tMosques('me.followedEmpty')}</p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {followedMosques.map((mosque) => (
                <div
                  key={mosque.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border px-4 py-3"
                >
                  <Link
                    href={`/mosques/${mosque.slug}`}
                    className="flex min-w-0 flex-1 flex-col gap-0.5 text-start hover:text-primary"
                  >
                    <span className="font-medium text-foreground">{mosque.name}</span>
                    {mosque.city && (
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <MapPin className="size-3.5" />
                        <span>{mosque.city}</span>
                      </span>
                    )}
                  </Link>
                  <FollowMosqueButton
                    mosqueId={mosque.id}
                    mosqueSlug={mosque.slug}
                    initialFollowing={true}
                    isAuthenticated={true}
                    size="sm"
                  />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dev B's circles component */}
      <MyCircles />
    </section>
  )
}
