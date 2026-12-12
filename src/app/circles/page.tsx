import Link from 'next/link'
import { getLocale, getTranslations } from 'next-intl/server'
import { BookOpen, ChevronRight, MessageSquare, Plus, Users } from 'lucide-react'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { getMyCircles } from '@/core/circles'
import { formatSurahRange } from '@/core/progress'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default async function CirclesPage() {
  const t = await getTranslations('circles')
  const locale = await getLocale()

  if (!isSupabaseConfigured()) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardHeader className="text-start">
          <CardTitle>{t('notConfigured.title')}</CardTitle>
          <CardDescription>{t('notConfigured.description')}</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return (
      <Card className="mx-auto max-w-lg">
        <CardHeader className="text-start">
          <CardTitle>{t('list.signInTitle')}</CardTitle>
          <CardDescription>{t('list.signInDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link href="/login?next=/circles">{t('list.signInButton')}</Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  const { teaching, children, member } = await getMyCircles(supabase, user.id)
  const isEmpty = teaching.length === 0 && children.length === 0 && member.length === 0

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-start">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {t('list.title')}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{t('list.subtitle')}</p>
        </div>
        <Button asChild className="w-full sm:w-auto">
          <Link href="/circles/new">
            <Plus className="size-4" />
            <span>{t('createCircle')}</span>
          </Link>
        </Button>
      </div>

      {isEmpty ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
            <Users className="size-10 text-muted-foreground/60" aria-hidden="true" />
            <div className="flex flex-col gap-1">
              <h2 className="text-base font-semibold text-foreground">{t('list.emptyTitle')}</h2>
              <p className="max-w-md text-sm text-muted-foreground">
                {t('list.emptyDescription')}
              </p>
            </div>
            <Button asChild>
              <Link href="/circles/new">
                <Plus className="size-4" />
                <span>{t('createCircle')}</span>
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-6">
          {/* Teaching */}
          {teaching.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="text-start text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                {t('list.groups.teaching')}
              </h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {teaching.map((item) => (
                  <Card
                    key={item.circle.id}
                    className="transition-colors hover:border-primary/40"
                  >
                    <CardHeader className="text-start">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge variant="default">{t(`types.${item.circle.type}`)}</Badge>
                        <Badge variant="secondary">{t(`roles.${item.role}`)}</Badge>
                      </div>
                      <CardTitle className="mt-2 text-base">
                        <Link
                          href={`/circles/${item.circle.id}`}
                          className="group inline-flex items-center gap-1 text-foreground hover:text-primary"
                        >
                          <span>{item.circle.name}</span>
                          <ChevronRight className="size-4 shrink-0 text-muted-foreground group-hover:text-primary rtl:rotate-180" />
                        </Link>
                      </CardTitle>
                      {item.mosqueName && (
                        <CardDescription>{item.mosqueName}</CardDescription>
                      )}
                    </CardHeader>
                    {item.circle.description && (
                      <CardContent className="pt-0 text-start">
                        <p className="line-clamp-2 text-sm text-muted-foreground">
                          {item.circle.description}
                        </p>
                      </CardContent>
                    )}
                  </Card>
                ))}
              </div>
            </section>
          )}

          {/* My children */}
          {children.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="text-start text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                {t('list.groups.children')}
              </h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {children.map((child) => (
                  <Card
                    key={child.studentId}
                    className="transition-colors hover:border-primary/40"
                  >
                    <CardHeader className="text-start">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="secondary">{t('roles.parent')}</Badge>
                          {child.unreadMessages > 0 && (
                            <Badge variant="default" className="gap-1 text-[11px]">
                              <MessageSquare className="size-3" />
                              <span>
                                {t('list.unreadMessages', { count: child.unreadMessages })}
                              </span>
                            </Badge>
                          )}
                        </div>
                        <BookOpen className="size-4 text-primary" aria-hidden="true" />
                      </div>
                      <CardTitle className="mt-2 text-base">
                        <Link
                          href={`/circles/${child.circleId}/students/${child.studentId}`}
                          className="group inline-flex items-center gap-1 text-foreground hover:text-primary"
                        >
                          <span>{child.studentName}</span>
                          <ChevronRight className="size-4 shrink-0 text-muted-foreground group-hover:text-primary rtl:rotate-180" />
                        </Link>
                      </CardTitle>
                      <CardDescription>
                        {t('list.childInCircle', { circle: child.circleName })}
                        {child.mosqueName ? ` · ${child.mosqueName}` : ''}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-3 pt-0 text-start">
                      <p className="text-xs text-muted-foreground">
                        {child.lastProgress
                          ? t('list.lastProgress', {
                              range: formatSurahRange(child.lastProgress, locale),
                            })
                          : t('list.noProgressYet')}
                      </p>
                      <div>
                        <Button asChild variant="outline" size="sm">
                          <Link href={`/circles/${child.circleId}/students/${child.studentId}`}>
                            {t('list.openChild')}
                          </Link>
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>
          )}

          {/* Member */}
          {member.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="text-start text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                {t('list.groups.member')}
              </h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {member.map((item) => (
                  <Card
                    key={item.circle.id}
                    className="transition-colors hover:border-primary/40"
                  >
                    <CardHeader className="text-start">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge variant="outline">{t(`types.${item.circle.type}`)}</Badge>
                        <Badge variant="secondary">{t(`roles.${item.role}`)}</Badge>
                      </div>
                      <CardTitle className="mt-2 text-base">
                        <Link
                          href={`/circles/${item.circle.id}`}
                          className="group inline-flex items-center gap-1 text-foreground hover:text-primary"
                        >
                          <span>{item.circle.name}</span>
                          <ChevronRight className="size-4 shrink-0 text-muted-foreground group-hover:text-primary rtl:rotate-180" />
                        </Link>
                      </CardTitle>
                      {item.mosqueName && (
                        <CardDescription>{item.mosqueName}</CardDescription>
                      )}
                    </CardHeader>
                  </Card>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  )
}
