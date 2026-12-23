import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import {
  CaretRightIcon,
  ChatsCircleIcon,
  LockSimpleIcon,
  MapPinIcon,
  PencilSimpleIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react/dist/ssr'
import { createClient, isSupabaseConfigured, getSessionUser } from '@/lib/supabase/server'
import { getSiteUrl } from '@/lib/site-url'
import { getCircle, listInvites, parseLearningSettings } from '@/core/circles'
import { getCircleChatUnread, listCircleMessages } from '@/core/circle-chat'
import {
  getCircleAggregateHeatmap,
  getHeatmapRange,
  getMyCircleCheckins,
  getMyCircleHeatmapVisibility,
  getSharedMemberHeatmaps,
  readHeatmapSettings,
} from '@/core/heatmap'
import { getTodaySessionState, type TodaySessionState } from '@/core/progress'
import { listStudents } from '@/core/students'
import { PageHeader, headerIconButton } from '@/components/shell/page-header'
import { EmptyState } from '@/components/social/empty-state'
import { CircleHeatmapPanel } from '@/features/circles/components/circle-heatmap-panel'
import { CircleMemberTabs } from '@/features/circles/components/circle-member-tabs'
import { CircleStaffTabs, type StaffTab } from '@/features/circles/components/circle-staff-tabs'
import { MemberList } from '@/features/circles/components/member-list'
import {
  CircleAvatar,
  CircleColumn,
  FEATURE_ICON,
  MetaChip,
  SectionHeading,
  TypeChip,
} from '@/features/circles/components/circle-ui'
import { enabledFeatures, readFriendsChat } from '@/features/circles/settings'
import { ChatEntryCard } from '@/features/chat/components/chat-entry-card'

export default async function CircleDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ tab?: string }>
}) {
  const [{ id }, { tab }] = await Promise.all([params, searchParams])
  const t = await getTranslations('circles')

  if (!isSupabaseConfigured()) {
    return (
      <>
        <PageHeader back="/circles" />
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
    redirect(`/login?next=${encodeURIComponent(`/circles/${id}`)}`)
  }

  const supabase = await createClient()
  const detail = await getCircle(supabase, id, user.id)
  if (!detail) {
    notFound()
  }

  const { circle } = detail
  const chatOn = Boolean(detail.myRole) && (circle.type === 'learning' || readFriendsChat(circle.settings))
  // Old links (?tab=chat) and notifications land on the chat screen.
  if (tab === 'chat' && chatOn) redirect(`/circles/${id}/chat`)
  const sessionDate = new Date().toISOString().slice(0, 10)
  const settings = parseLearningSettings(circle.settings)
  const heatmapSettings = readHeatmapSettings(circle.settings)
  const features = enabledFeatures(circle.type, circle.settings)
  const emptyTodayState: TodaySessionState = {
    session: null,
    attendanceByStudent: {},
    progressCountByStudent: {},
  }

  const heatmapRange = getHeatmapRange(sessionDate, 52)
  const shouldLoadHeatmap = Boolean(detail.myRole && heatmapSettings.enabled)

  const [students, invites, todayState, latestMessages, chatUnread, heatmapData] = await Promise.all([
    detail.isStaff ? listStudents(supabase, id) : Promise.resolve([]),
    detail.isStaff ? listInvites(supabase, id) : Promise.resolve([]),
    detail.isStaff && circle.type === 'learning'
      ? getTodaySessionState(supabase, id, sessionDate)
      : Promise.resolve(emptyTodayState),
    chatOn ? listCircleMessages(supabase, id, { limit: 1, currentUserId: user.id }) : Promise.resolve([]),
    chatOn ? getCircleChatUnread(supabase) : Promise.resolve(new Map<string, number>()),
    shouldLoadHeatmap
      ? Promise.all([
          getMyCircleCheckins(supabase, id, user.id, heatmapRange.from, heatmapRange.to),
          getMyCircleHeatmapVisibility(supabase, id, user.id),
          getCircleAggregateHeatmap(supabase, id, heatmapRange.from, heatmapRange.to),
          getSharedMemberHeatmaps(supabase, id, user.id, heatmapRange.from, heatmapRange.to),
        ])
      : Promise.resolve(null),
  ])

  const heatmapPanel = heatmapData ? (
    <CircleHeatmapPanel
      circleId={circle.id}
      goal={heatmapSettings.goal}
      serverToday={sessionDate}
      initialMyDates={heatmapData[0]}
      initialVisible={heatmapData[1]}
      initialCircleCounts={heatmapData[2]}
      sharedMembers={heatmapData[3]}
    />
  ) : undefined

  // Counts we can state truthfully: staff see the whole roster and all members;
  // in a friends circle members see each other. Parents/students only see the teachers.
  const counts: string[] = []
  if (!detail.myRole) {
    // Not a member (e.g. a circle listed on its mosque page): RLS hides the members.
  } else if (circle.type === 'learning') {
    if (detail.isStaff) counts.push(t('detail.studentsCount', { count: students.length }))
    counts.push(t('detail.teachersCount', { count: detail.teachers.length }))
  } else {
    counts.push(t('detail.membersCount', { count: detail.members.length }))
  }

  return (
    <>
      <PageHeader
        back="/circles"
        title={circle.name}
        end={
          detail.isStaff ? (
            <Link
              href={`/circles/${circle.id}/edit`}
              aria-label={t('edit.open')}
              title={t('edit.open')}
              className={headerIconButton}
            >
              <PencilSimpleIcon />
            </Link>
          ) : undefined
        }
      />
      <CircleColumn className="pb-8">
        {/* Header */}
        <div className="flex items-center gap-4 px-4 pt-5">
          <CircleAvatar name={circle.name} size={80} />
          <div className="min-w-0 flex-1 text-start">
            <h2 className="text-title font-semibold leading-tight text-ink">
              <bdi>{circle.name}</bdi>
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <TypeChip type={circle.type} label={t(`types.${circle.type}`)} />
              {detail.myRole && <MetaChip>{t(`roles.${detail.myRole}`)}</MetaChip>}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1.5 px-4 pt-4 text-start">
          {counts.length > 0 && (
            <p className="text-small font-medium text-ink">{counts.join(' · ')}</p>
          )}
          {detail.mosque && (
            <Link
              href={`/mosques/${detail.mosque.slug}`}
              className="flex w-fit items-center gap-1.5 text-small text-ink-2 hover:text-ink hover:underline"
            >
              <MapPinIcon aria-hidden="true" className="size-4 shrink-0" />
              {detail.mosque.name}
            </Link>
          )}
          {circle.description && (
            <p dir="auto" className="text-start text-body text-ink">
              {circle.description}
            </p>
          )}
        </div>

        {features.length > 0 && (
          <ul className="flex flex-wrap gap-1.5 px-4 pt-3" aria-label={t('new.settingsTitleLearning')}>
            {features.map((f) => {
              const Icon = FEATURE_ICON[f]
              return (
                <li
                  key={f}
                  className="inline-flex h-7 items-center gap-1.5 rounded-full bg-fill px-3 text-meta font-medium text-ink"
                >
                  <Icon aria-hidden="true" className="size-4" />
                  {t(`features.${f}`)}
                </li>
              )
            })}
          </ul>
        )}

        {chatOn && (
          <div className="pt-5">
            <ChatEntryCard
              href={`/circles/${circle.id}/chat`}
              kind={circle.type === 'friends' ? 'group' : 'announcements'}
              unread={chatUnread.get(circle.id) ?? 0}
              last={
                latestMessages[0]
                  ? {
                      body: latestMessages[0].body,
                      authorName: latestMessages[0].author_name,
                      mine: latestMessages[0].author_id === user.id,
                      at: latestMessages[0].created_at,
                    }
                  : null
              }
            />
          </div>
        )}

        <div className="pt-5">
          {detail.isStaff ? (
            <CircleStaffTabs
              initialTab={tab as StaffTab | undefined}
              circleId={circle.id}
              circleName={circle.name}
              circleType={circle.type}
              settings={settings}
              sessionDate={sessionDate}
              todayState={todayState}
              siteUrl={getSiteUrl()}
              students={students}
              invites={invites}
              members={detail.members}
              currentUserId={user.id}
              heatmapPanel={heatmapPanel}
            />
          ) : !detail.myRole ? (
            <p className="mx-4 flex items-start gap-2 rounded-xl bg-muted p-3 text-start text-small text-ink-2">
              <LockSimpleIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              {t('detail.inviteOnly')}
            </p>
          ) : (
            <CircleMemberTabs
              initialTab={tab}
              heatmapPanel={heatmapPanel}
              overview={
                circle.type === 'friends' ? (
                  <div className="border-t border-line">
                    <SectionHeading>{t('detail.membersTitle')}</SectionHeading>
                    <MemberList members={detail.members} currentUserId={user.id} />
                  </div>
                ) : (
                  <div className="border-t border-line">
                    {detail.myChildren.length > 0 && (
                      <section aria-labelledby="circle-children">
                        <SectionHeading id="circle-children">
                          {t('detail.yourChildrenTitle')}
                        </SectionHeading>
                        <ul>
                          {detail.myChildren.map((child) => (
                            <li key={child.id}>
                              <Link
                                href={
                                  settings.parent_notes
                                    ? `/circles/${circle.id}/students/${child.id}/chat`
                                    : `/circles/${circle.id}/students/${child.id}`
                                }
                                className="flex min-h-16 items-center gap-3 px-4 py-2 transition-colors hover:bg-muted/60"
                              >
                                <CircleAvatar name={child.display_name} size={44} ring="fresh" />
                                <span className="min-w-0 flex-1 text-start">
                                  <span className="block text-name font-semibold text-ink">
                                    {child.display_name}
                                  </span>
                                  <span className="flex items-center gap-1 text-meta text-ink-2">
                                    {settings.parent_notes && (
                                      <ChatsCircleIcon aria-hidden="true" className="size-3.5" />
                                    )}
                                    {t('detail.openChildChat')}
                                  </span>
                                </span>
                                <CaretRightIcon
                                  aria-hidden="true"
                                  className="size-5 text-ink-2 rtl:-scale-x-100"
                                />
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}
                    <section aria-labelledby="circle-teachers">
                      <SectionHeading id="circle-teachers">
                        {t('detail.teachersTitle')}
                      </SectionHeading>
                      <MemberList members={detail.teachers} currentUserId={user.id} />
                    </section>
                    <p className="mx-4 mt-4 flex items-start gap-2 rounded-xl bg-muted p-3 text-start text-small text-ink-2">
                      <LockSimpleIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                      {t('detail.memberNote')}
                    </p>
                  </div>
                )
              }
            />
          )}
        </div>
      </CircleColumn>
    </>
  )
}
