'use client'

import { useMemo, useState, useSyncExternalStore, useTransition } from 'react'
import { useTranslations } from 'next-intl'
import {
  CheckCircleIcon,
  CircleNotchIcon,
  EyeIcon,
  EyeSlashIcon,
  FireIcon,
  TargetIcon,
} from '@phosphor-icons/react'
import { toast } from 'sonner'
import { computeStreak, type SharedMemberHeatmap } from '@/core/heatmap'
import {
  setCircleHeatmapVisibilityAction,
  toggleCircleCheckinAction,
} from '@/features/circles/actions'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import { CircleAvatar } from './circle-ui'
import { ContributionHeatmap } from './contribution-heatmap'

export interface CircleHeatmapPanelProps {
  circleId: string
  goal: string | null
  serverToday: string
  initialMyDates: string[]
  initialVisible: boolean
  initialCircleCounts: Record<string, number>
  sharedMembers: SharedMemberHeatmap[]
}

const noopSubscribe = () => () => {}

function getBrowserLocalDate(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function CircleHeatmapPanel({
  circleId,
  goal,
  serverToday,
  initialMyDates,
  initialVisible,
  initialCircleCounts,
  sharedMembers,
}: CircleHeatmapPanelProps) {
  const t = useTranslations('circles.detail.heatmap')
  const isClient = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  )
  const today = isClient ? getBrowserLocalDate() : serverToday

  const [myDates, setMyDates] = useState<string[]>(initialMyDates)
  const [visible, setVisible] = useState(initialVisible)
  const [circleCounts, setCircleCounts] = useState<Record<string, number>>(initialCircleCounts)
  const [isTogglingCheckin, startCheckinTransition] = useTransition()
  const [isTogglingVisibility, startVisibilityTransition] = useTransition()

  const myDatesSet = useMemo(() => new Set(myDates), [myDates])
  const checkedInToday = myDatesSet.has(today)
  const streak = useMemo(() => computeStreak(myDatesSet, today), [myDatesSet, today])

  const myCounts = useMemo(() => {
    const map: Record<string, number> = {}
    for (const d of myDates) map[d] = 1
    return map
  }, [myDates])

  const handleToggleToday = () => {
    const nextCheckedIn = !checkedInToday
    const prevDates = myDates
    const prevCircleCounts = circleCounts

    // Optimistic update for both personal and circle heatmaps
    setMyDates((prev) =>
      nextCheckedIn
        ? prev.includes(today)
          ? prev
          : [...prev, today]
        : prev.filter((d) => d !== today),
    )
    setCircleCounts((prev) => ({
      ...prev,
      [today]: Math.max(0, (prev[today] ?? 0) + (nextCheckedIn ? 1 : -1)),
    }))

    startCheckinTransition(async () => {
      const res = await toggleCircleCheckinAction({
        circle_id: circleId,
        checkin_date: today,
      })

      if (!res.ok) {
        setMyDates(prevDates)
        setCircleCounts(prevCircleCounts)
        toast.error(res.error)
        return
      }

      toast.success(res.data.checkedIn ? t('confirmedToast') : t('undoneToast'))
    })
  }

  const handleVisibilityChange = (nextVisible: boolean) => {
    const prev = visible
    setVisible(nextVisible)

    startVisibilityTransition(async () => {
      const res = await setCircleHeatmapVisibilityAction({
        circle_id: circleId,
        visible: nextVisible,
      })
      if (!res.ok) {
        setVisible(prev)
        toast.error(res.error)
        return
      }
      toast.success(nextVisible ? t('visibilityOnToast') : t('visibilityOffToast'))
    })
  }

  return (
    <div className="flex flex-col gap-4 px-4 pt-4">
      {/* Goal banner + Confirm today button */}
      <div className="flex flex-col gap-3 rounded-xl border border-line bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 text-start">
          <div className="flex items-center gap-1.5 text-meta font-semibold uppercase tracking-wide text-ink-2">
            <TargetIcon aria-hidden="true" className="size-4 text-primary" />
            <span>{t('goalLabel')}</span>
          </div>
          <p dir="auto" className="mt-1 text-heading font-semibold text-ink">
            {goal ?? t('defaultGoal')}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-small text-ink-2">
            <FireIcon aria-hidden="true" className="size-4 text-emerald-600" weight="fill" />
            <span>
              {streak > 0 ? t('streakActive', { count: streak }) : t('streakZero')}
            </span>
          </p>
        </div>

        <Button
          type="button"
          size="lg"
          variant={checkedInToday ? 'secondary' : 'default'}
          disabled={isTogglingCheckin}
          onClick={handleToggleToday}
          className={cn(
            'w-full shrink-0 sm:w-auto',
            checkedInToday && 'border border-emerald-600/30 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300',
          )}
        >
          {isTogglingCheckin ? (
            <CircleNotchIcon className="size-4 animate-spin" />
          ) : (
            <CheckCircleIcon weight={checkedInToday ? 'fill' : 'regular'} className="size-5" />
          )}
          <span>{checkedInToday ? t('doneToday') : t('confirmToday')}</span>
        </Button>
      </div>

      {/* Card 1: My consistency (binary) + privacy toggle */}
      <section className="flex flex-col gap-3 rounded-xl border border-line bg-card p-4">
        <ContributionHeatmap
          counts={myCounts}
          mode="binary"
          today={today}
          title={t('myConsistencyTitle')}
          subtitle={t('myConsistencySubtitle', { count: myDates.length })}
        />

        <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
          <div className="flex min-w-0 items-start gap-2.5 text-start">
            {visible ? (
              <EyeIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
            ) : (
              <EyeSlashIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ink-2" />
            )}
            <div className="min-w-0">
              <label
                htmlFor={`heatmap-vis-${circleId}`}
                className="block cursor-pointer text-small font-medium text-ink"
              >
                {t('visibilityLabel')}
              </label>
              <p className="text-meta text-ink-2">{t('visibilityHint')}</p>
            </div>
          </div>
          <Switch
            id={`heatmap-vis-${circleId}`}
            checked={visible}
            disabled={isTogglingVisibility}
            onCheckedChange={handleVisibilityChange}
          />
        </div>
      </section>

      {/* Card 2: Circle consistency (4-level aggregate) */}
      <section className="flex flex-col gap-3 rounded-xl border border-line bg-card p-4">
        <ContributionHeatmap
          counts={circleCounts}
          mode="levels"
          today={today}
          title={t('circleConsistencyTitle')}
          subtitle={t('circleConsistencySubtitle')}
        />
      </section>

      {/* Card 3: Circle members' shared heatmaps */}
      <section className="flex flex-col gap-3 rounded-xl border border-line bg-card p-4">
        <div className="text-start">
          <h4 className="text-name font-semibold text-ink">{t('membersTitle')}</h4>
          <p className="text-meta text-ink-2">{t('membersSubtitle')}</p>
        </div>

        {sharedMembers.length === 0 ? (
          <p className="py-2 text-start text-small text-ink-2">{t('membersEmpty')}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {sharedMembers.map((member) => {
              const memberCounts: Record<string, number> = {}
              for (const d of member.dates) memberCounts[d] = 1
              return (
                <li key={member.userId} className="flex flex-col gap-2.5 py-3.5 first:pt-1 last:pb-0">
                  <div className="flex items-center gap-2.5 text-start">
                    <CircleAvatar name={member.displayName} size={32} />
                    <div className="min-w-0">
                      <p className="truncate text-small font-semibold text-ink">
                        {member.displayName}
                      </p>
                      <p className="text-meta text-ink-2">
                        {t('memberDaysCount', { count: member.dates.length })}
                      </p>
                    </div>
                  </div>
                  <ContributionHeatmap
                    counts={memberCounts}
                    mode="binary"
                    today={today}
                  />
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
