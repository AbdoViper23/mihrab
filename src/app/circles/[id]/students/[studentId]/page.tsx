import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getLocale, getTranslations } from 'next-intl/server'
import { ArrowLeft, BookOpen, CalendarCheck } from 'lucide-react'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { getCircle, parseLearningSettings } from '@/core/circles'
import {
  formatStars,
  formatSurahRange,
  getStudentTimeline,
  listMessages,
  markStudentNotificationsRead,
} from '@/core/progress'
import { getStudent } from '@/core/students'
import { StudentMessageThread } from '@/features/circles/components/student-message-thread'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default async function StudentDetailPage({
  params,
}: {
  params: Promise<{ id: string; studentId: string }>
}) {
  const { id, studentId } = await params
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
    redirect(`/login?next=${encodeURIComponent(`/circles/${id}/students/${studentId}`)}`)
  }

  const [student, circleDetail] = await Promise.all([
    getStudent(supabase, id, studentId),
    getCircle(supabase, id, user.id),
  ])

  if (!student || !circleDetail) {
    notFound()
  }

  // Mark related progress/message notifications read when opening this student's page
  await markStudentNotificationsRead(supabase, id, studentId).catch(() => undefined)

  const [timeline, messages] = await Promise.all([
    getStudentTimeline(supabase, studentId),
    listMessages(supabase, studentId),
  ])

  const settings = parseLearningSettings(circleDetail.circle.settings)
  const { attendanceSummary, days } = timeline

  const formatDateLabel = (isoDate: string) => {
    try {
      return new Intl.DateTimeFormat(locale, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }).format(new Date(`${isoDate}T12:00:00Z`))
    } catch {
      return isoDate
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-2 text-start">
        <Button asChild variant="ghost" size="sm" className="-ms-2 w-fit text-muted-foreground">
          <Link href={`/circles/${id}`}>
            <ArrowLeft className="size-4 rtl:rotate-180" />
            <span>{t('studentPage.backToCircle')}</span>
          </Link>
        </Button>

        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          {student.display_name}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t('studentPage.inCircle', { circle: circleDetail.circle.name })}
        </p>

        {/* Attendance summary pill */}
        {settings.attendance && (
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="gap-1.5 py-1 text-xs">
              <CalendarCheck className="size-3.5 text-primary" />
              <span>
                {attendanceSummary.total > 0
                  ? t('studentPage.attendanceSummary', {
                      present: attendanceSummary.present,
                      total: attendanceSummary.total,
                    })
                  : t('studentPage.noAttendanceYet')}
              </span>
            </Badge>
            {attendanceSummary.late > 0 && (
              <Badge variant="outline" className="text-xs">
                {t('detail.session.attendance.late')}: {attendanceSummary.late}
              </Badge>
            )}
            {attendanceSummary.absent > 0 && (
              <Badge variant="outline" className="text-xs">
                {t('detail.session.attendance.absent')}: {attendanceSummary.absent}
              </Badge>
            )}
            {attendanceSummary.excused > 0 && (
              <Badge variant="outline" className="text-xs">
                {t('detail.session.attendance.excused')}: {attendanceSummary.excused}
              </Badge>
            )}
          </div>
        )}
      </div>

      {/* Progress & attendance timeline */}
      <Card>
        <CardHeader className="text-start">
          <CardTitle className="flex items-center gap-2 text-base">
            <BookOpen className="size-4 text-primary" />
            <span>{t('studentPage.timelineTitle')}</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {days.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {t('studentPage.timelineEmpty')}
            </p>
          ) : (
            <ol className="flex flex-col divide-y">
              {days.map((day) => (
                <li key={day.date} className="flex flex-col gap-2.5 py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-start">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {formatDateLabel(day.date)}
                      </span>
                      {day.sessionTitle && (
                        <span className="text-xs text-muted-foreground">
                          · {day.sessionTitle}
                        </span>
                      )}
                    </div>
                    {day.attendance && (
                      <Badge
                        variant={day.attendance === 'present' ? 'default' : 'secondary'}
                        className="text-xs"
                      >
                        {t(`detail.session.attendance.${day.attendance}`)}
                      </Badge>
                    )}
                  </div>

                  {day.progress.length > 0 && (
                    <div className="flex flex-col gap-2">
                      {day.progress.map((entry) => {
                        const rangeLabel = formatSurahRange(entry, locale)
                        const kindLabel = t(`detail.session.kinds.${entry.kind}`)
                        const tajweedStars = formatStars(entry.tajweed_rating)
                        const fluencyStars = formatStars(entry.fluency_rating)

                        return (
                          <div
                            key={entry.id}
                            className="flex flex-col gap-1.5 rounded-lg border bg-muted/30 p-3 text-start"
                          >
                            <div className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-foreground">
                              <span>{rangeLabel}</span>
                              <span className="text-muted-foreground">·</span>
                              <Badge variant="outline" className="text-[11px]">
                                {kindLabel}
                              </Badge>
                              {tajweedStars && (
                                <span className="text-xs text-amber-700 dark:text-amber-400">
                                  · {t('studentPage.tajweedLabel', { stars: tajweedStars })}
                                </span>
                              )}
                              {fluencyStars && (
                                <span className="text-xs text-amber-700 dark:text-amber-400">
                                  · {t('studentPage.fluencyLabel', { stars: fluencyStars })}
                                </span>
                              )}
                              {entry.grade != null && (
                                <Badge variant="secondary" className="text-[11px]">
                                  {t('studentPage.gradeLabel', { grade: entry.grade })}
                                </Badge>
                              )}
                            </div>

                            {entry.note && (
                              <p className="text-sm text-muted-foreground">{entry.note}</p>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>

      {/* Message thread */}
      {(settings.parent_notes || circleDetail.isStaff) && (
        <StudentMessageThread
          circleId={id}
          studentId={studentId}
          currentUserId={user.id}
          messages={messages}
        />
      )}
    </div>
  )
}
