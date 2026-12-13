import { getTranslations } from 'next-intl/server'
import { FireIcon } from '@phosphor-icons/react/dist/ssr'
import { createClient, getSessionUser, isSupabaseConfigured } from '@/lib/supabase/server'
import {
  computeStreak,
  getHeatmapRange,
  getUserOverallHeatmap,
} from '@/core/heatmap'
import { ContributionHeatmap } from './contribution-heatmap'
import { SectionHeading } from './circle-ui'

/**
 * Signed-in user's personal overall consistency heatmap across all circles.
 * Rendered on `/me` for the signed-in user only.
 */
export async function MyOverallHeatmap() {
  if (!isSupabaseConfigured()) return null

  const user = await getSessionUser()
  if (!user) return null

  const [t, supabase] = await Promise.all([
    getTranslations('circles.overallHeatmap'),
    createClient(),
  ])

  const today = new Date().toISOString().slice(0, 10)
  const range = getHeatmapRange(today, 52)
  const summary = await getUserOverallHeatmap(
    supabase,
    user.id,
    range.from,
    range.to,
  ).catch(() => null)

  if (!summary) return null

  const streak = computeStreak(new Set(Object.keys(summary.counts)), today)

  return (
    <section aria-labelledby="me-overall-heatmap">
      <SectionHeading
        id="me-overall-heatmap"
        aside={
          streak > 0 ? (
            <span className="inline-flex items-center gap-1 text-meta font-semibold text-emerald-700 dark:text-emerald-400">
              <FireIcon aria-hidden="true" weight="fill" className="size-3.5" />
              <span>{t('streakActive', { count: streak })}</span>
            </span>
          ) : null
        }
      >
        {t('title')}
      </SectionHeading>

      <div className="px-4">
        <div className="rounded-xl border border-line bg-card p-3.5">
          <ContributionHeatmap
            counts={summary.counts}
            mode="levels"
            today={today}
            subtitle={
              summary.totalCheckins > 0
                ? t('summary', {
                    checkins: summary.totalCheckins,
                    days: summary.activeDays,
                  })
                : t('emptyHint')
            }
            unitLabel={t('unitLabel')}
          />
        </div>
      </div>
    </section>
  )
}
