import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getLocale, getTranslations } from 'next-intl/server'
import { BookOpenTextIcon, StarIcon, WarningCircleIcon } from '@phosphor-icons/react/dist/ssr'
import { createClient, isSupabaseConfigured, getSessionUser } from '@/lib/supabase/server'
import { getCircle, parseLearningSettings } from '@/core/circles'
import {
  formatSurahRange,
  getStudentTimeline,
  listMessages,
  markStudentNotificationsRead,
} from '@/core/progress'
import { getStudent } from '@/core/students'
import { PageHeader } from '@/components/shell/page-header'
import { EmptyState } from '@/components/social/empty-state'
import { CircleAvatar, CircleColumn, MetaChip } from '@/features/circles/components/circle-ui'
import { ChatEntryCard } from '@/features/chat/components/chat-entry-card'
import { cn } from '@/lib/utils'

function Stars({ value, label }: { value: number | null; label: string }) {
  if (!value || value < 1) return null
  const n = Math.max(1, Math.min(5, Math.round(value)))
  return (
    <span className="inline-flex items-center gap-1.5 text-meta text-ink-2">
      {label}
      <span className="inline-flex" role="img" aria-label={`${n}/5`}>
        {[1, 2, 3, 4, 5].map((i) => (
          <StarIcon
            key={i}
            aria-hidden="true"
            weight={i <= n ? 'fill' : 'regular'}
            className={cn('size-3.5', i <= n ? 'text-ink' : 'text-seen')}
          />
        ))}
      </span>
    </span>
  )
}

export default async function StudentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; studentId: string }>
  searchParams: Promise<{ tab?: string }>
}) {
  const [{ id, studentId }, { tab }] = await Promise.all([params, searchParams])
  const t = await getTranslations('circles')
  const locale = await getLocale()

  if (!isSupabaseConfigured()) {
    return (
      <>
        <PageHeader back={`/circles/${id}`} />
        <EmptyState
          icon={WarningCircleIcon}
          title={t('notConfigured.title')}
          body={t('notConfigured.description')}
        />
      </>
    )
  }

  const user = await getSessionUser()

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/circles/${id}/students/${studentId}`)}`)
  }

  const supabase = await createClient()
  const base = `/circles/${id}/students/${studentId}`
  const [student, circleDetail, timeline, messages, unreadMessages] = await Promise.all([
    getStudent(supabase, id, studentId),
    getCircle(supabase, id, user.id),
    getStudentTimeline(supabase, studentId),
    listMessages(supabase, studentId),
    supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('type', 'message.new')
      .in('link', [base, `${base}/chat`])
      .is('read_at', null)
      .then(({ count }) => count ?? 0),
    // Opening the page marks its progress notifications read (messages: when the chat opens).
    markStudentNotificationsRead(supabase, id, studentId, 'progress').catch(() => undefined),
  ])

  if (!student || !circleDetail) {
    notFound()
  }

  const settings = parseLearningSettings(circleDetail.circle.settings)
  const { attendanceSummary, days } = timeline
  const showChat = settings.parent_notes || circleDetail.isStaff
  // Old links (?tab=chat) land on the chat screen.
  if (showChat && tab === 'chat') redirect(`${base}/chat`)
  const lastMessage = messages[messages.length - 1]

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

  const stats = [
    {
      key: 'present',
      value: t('studentPage.ofSessions', {
        present: attendanceSummary.present,
        total: attendanceSummary.total,
      }),
      label: t('studentPage.present'),
    },
    { key: 'late', value: String(attendanceSummary.late), label: t('studentPage.late') },
    { key: 'absent', value: String(attendanceSummary.absent), label: t('studentPage.absent') },
  ]

  return (
    <>
      <PageHeader back={`/circles/${id}`} title={student.display_name} />
      <CircleColumn className="pb-8">
        <div className="flex items-center gap-4 px-4 pt-5">
          <CircleAvatar name={student.display_name} size={72} ring="fresh" />
          <div className="min-w-0 flex-1 text-start">
            <h2 className="text-title font-semibold leading-tight text-ink">{student.display_name}</h2>
            <Link
              href={`/circles/${id}`}
              className="mt-1 block text-small text-ink-2 hover:text-ink hover:underline"
            >
              {t('studentPage.inCircle', { circle: circleDetail.circle.name })}
            </Link>
          </div>
        </div>

        {settings.attendance &&
          (attendanceSummary.total > 0 ? (
            <dl className="mx-4 mt-4 grid grid-cols-3 divide-x divide-line rounded-xl border border-line py-3 rtl:divide-x-reverse">
              {stats.map((s) => (
                <div key={s.key} className="flex flex-col items-center gap-0.5 px-2 text-center">
                  <dd className="text-heading font-semibold tabular-nums text-ink">{s.value}</dd>
                  <dt className="order-last text-meta text-ink-2">{s.label}</dt>
                </div>
              ))}
            </dl>
          ) : (
            <p className="px-4 pt-3 text-start text-small text-ink-2">{t('studentPage.noAttendanceYet')}</p>
          ))}

        {showChat && (
          <div className="pt-5">
            <ChatEntryCard
              href={`${base}/chat`}
              kind={circleDetail.isStaff ? 'privateStaff' : 'private'}
              unread={unreadMessages}
              last={
                lastMessage
                  ? {
                      body: lastMessage.body,
                      authorName: lastMessage.author_name,
                      mine: lastMessage.author_id === user.id,
                      at: lastMessage.created_at,
                    }
                  : null
              }
            />
          </div>
        )}

        <section aria-label={t('studentPage.tabs.timeline')} className="mt-5 border-t border-line">

            {days.length === 0 ? (
              <EmptyState
                icon={BookOpenTextIcon}
                title={t('studentPage.timelineEmpty')}
                body={t('studentPage.timelineEmptyBody')}
              />
            ) : (
              <ol className="px-4 pt-5">
                {days.map((day, index) => {
                  const last = index === days.length - 1
                  return (
                    <li key={day.date} className="relative ps-8 pb-6 last:pb-0">
                      {!last && (
                        <span aria-hidden="true" className="absolute start-[7px] top-5 bottom-0 w-px bg-line" />
                      )}
                      <span
                        aria-hidden="true"
                        className={cn(
                          'absolute start-0 top-[3px] size-[15px] rounded-full border-[3px] border-background ring-1',
                          day.attendance === 'absent'
                            ? 'bg-destructive ring-destructive/30'
                            : day.attendance === 'present'
                              ? 'bg-ink ring-ink/20'
                              : 'bg-seen ring-line',
                        )}
                      />
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-start">
                        <p className="min-w-0 text-name text-ink">
                          <span className="font-semibold">{formatDateLabel(day.date)}</span>
                          {day.sessionTitle && (
                            <span className="text-ink-2">
                              {' · '}
                              <bdi>{day.sessionTitle}</bdi>
                            </span>
                          )}
                        </p>
                        {day.attendance && (
                          <span
                            className={cn(
                              'inline-flex h-6 items-center rounded-full px-2.5 text-meta font-semibold',
                              day.attendance === 'present'
                                ? 'bg-ink text-on-ink'
                                : day.attendance === 'absent'
                                  ? 'bg-destructive text-white'
                                  : 'bg-fill text-ink',
                            )}
                          >
                            {t(`detail.session.attendance.${day.attendance}`)}
                          </span>
                        )}
                      </div>

                      {day.progress.length > 0 && (
                        <div className="mt-3 flex flex-col gap-2">
                          {day.progress.map((entry) => (
                            <div key={entry.id} className="flex flex-col gap-2 rounded-xl border border-line p-3 text-start">
                              <div className="flex flex-wrap items-center gap-2">
                                <BookOpenTextIcon aria-hidden="true" className="size-[18px] text-ink-2" />
                                <span className="text-name font-semibold text-ink">
                                  {formatSurahRange(entry, locale)}
                                </span>
                                <MetaChip className="h-5 px-2">
                                  {t(`detail.session.kinds.${entry.kind}`)}
                                </MetaChip>
                                {settings.grades && entry.grade != null && (
                                  <span className="ms-auto inline-flex h-6 items-center rounded-full bg-gold px-2.5 text-meta font-semibold text-brand-navy">
                                    {t('studentPage.gradeLabel', { grade: entry.grade })}
                                  </span>
                                )}
                              </div>
                              {(entry.tajweed_rating || entry.fluency_rating) && (
                                <div className="flex flex-wrap gap-x-4 gap-y-1">
                                  <Stars value={entry.tajweed_rating} label={t('studentPage.tajweed')} />
                                  <Stars value={entry.fluency_rating} label={t('studentPage.fluency')} />
                                </div>
                              )}
                              {entry.note && (
                                <p dir="auto" className="border-s-2 border-line ps-3 text-start text-small text-ink">
                                  {entry.note}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </li>
                  )
                })}
              </ol>
            )}
        </section>
      </CircleColumn>
    </>
  )
}
