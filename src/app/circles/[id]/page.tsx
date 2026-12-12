import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { ArrowLeft, ChevronRight, MapPin, User } from 'lucide-react'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { getSiteUrl } from '@/lib/site-url'
import { getCircle, listInvites, parseLearningSettings } from '@/core/circles'
import { getTodaySessionState, type TodaySessionState } from '@/core/progress'
import { listStudents } from '@/core/students'
import { CircleStaffTabs } from '@/features/circles/components/circle-staff-tabs'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default async function CircleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const t = await getTranslations('circles')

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
    redirect(`/login?next=${encodeURIComponent(`/circles/${id}`)}`)
  }

  const detail = await getCircle(supabase, id, user.id)
  if (!detail) {
    notFound()
  }

  const sessionDate = new Date().toISOString().slice(0, 10)
  const settings = parseLearningSettings(detail.circle.settings)
  const emptyTodayState: TodaySessionState = {
    session: null,
    attendanceByStudent: {},
    progressCountByStudent: {},
  }

  const [students, invites, todayState] = detail.isStaff
    ? await Promise.all([
        listStudents(supabase, id),
        listInvites(supabase, id),
        getTodaySessionState(supabase, id, sessionDate),
      ])
    : [[], [], emptyTodayState]

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2 text-start">
        <Button asChild variant="ghost" size="sm" className="-ms-2 w-fit text-muted-foreground">
          <Link href="/circles">
            <ArrowLeft className="size-4 rtl:rotate-180" />
            <span>{t('detail.backToCircles')}</span>
          </Link>
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="default">{t(`types.${detail.circle.type}`)}</Badge>
          {detail.myRole && (
            <Badge variant="secondary">{t(`roles.${detail.myRole}`)}</Badge>
          )}
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          {detail.circle.name}
        </h1>

        {detail.mosque && (
          <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <MapPin className="size-4 text-primary/80" />
            <Link
              href={`/mosques/${detail.mosque.slug}`}
              className="hover:text-primary hover:underline"
            >
              {detail.mosque.name}
            </Link>
          </div>
        )}

        {detail.circle.description && (
          <p className="max-w-2xl text-sm text-muted-foreground">
            {detail.circle.description}
          </p>
        )}
      </div>

      {detail.isStaff ? (
        <CircleStaffTabs
          circleId={detail.circle.id}
          circleName={detail.circle.name}
          circleType={detail.circle.type}
          settings={settings}
          sessionDate={sessionDate}
          todayState={todayState}
          siteUrl={getSiteUrl()}
          students={students}
          invites={invites}
        />
      ) : (
        <div className="flex flex-col gap-4">
          {detail.myChildren.length > 0 && (
            <Card>
              <CardHeader className="text-start">
                <CardTitle className="text-base">{t('detail.yourChildrenTitle')}</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="flex flex-col divide-y">
                  {detail.myChildren.map((child) => (
                    <li key={child.id} className="py-2.5 first:pt-0 last:pb-0">
                      <Link
                        href={`/circles/${detail.circle.id}/students/${child.id}`}
                        className="group flex items-center justify-between text-start"
                      >
                        <span className="text-sm font-medium text-foreground group-hover:text-primary">
                          {child.display_name}
                        </span>
                        <ChevronRight className="size-4 text-muted-foreground group-hover:text-primary rtl:rotate-180" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="text-start">
              <CardTitle className="text-base">{t('detail.overviewTitle')}</CardTitle>
              <CardDescription>{t('detail.overviewReadOnly')}</CardDescription>
            </CardHeader>
            {detail.teachers.length > 0 && (
              <CardContent className="flex flex-col gap-2 text-start">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t('detail.teachersTitle')}
                </p>
                <ul className="flex flex-col gap-1.5">
                  {detail.teachers.map((teacher) => (
                    <li
                      key={teacher.user_id}
                      className="flex items-center gap-2 text-sm text-foreground"
                    >
                      <User className="size-4 text-primary/80" />
                      <span>{teacher.display_name}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            )}
          </Card>
        </div>
      )}
    </div>
  )
}
