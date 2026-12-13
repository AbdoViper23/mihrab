'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ArrowSquareOutIcon, ClockIcon, FolderOpenIcon, PauseCircleIcon, PencilSimpleIcon, PlayCircleIcon, PlusIcon } from '@phosphor-icons/react'
import { toast } from 'sonner'
import type { LessonSeriesRow } from '@/core/mosques'
import { toggleLessonSeriesActiveAction } from '@/features/lessons/actions'
import { LessonSeriesForm } from '@/features/lessons/components/lesson-series-form'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

interface LessonSeriesManagerProps {
  mosqueId: string
  mosqueSlug: string
  seriesList: LessonSeriesRow[]
}

export function LessonSeriesManager({
  mosqueId,
  mosqueSlug,
  seriesList,
}: LessonSeriesManagerProps) {
  const router = useRouter()
  const t = useTranslations('lessons')
  const [isPending, startTransition] = useTransition()
  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<LessonSeriesRow | null>(null)

  function handleToggleActive(series: LessonSeriesRow) {
    const nextActive = !series.is_active
    startTransition(async () => {
      const res = await toggleLessonSeriesActiveAction(
        series.id,
        mosqueId,
        mosqueSlug,
        nextActive,
      )
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success(nextActive ? t('manage.reactivated') : t('manage.deactivated'))
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 pt-3">
        <div className="min-w-0 text-start">
          <h2 className="text-heading font-semibold text-ink">{t('manage.title')}</h2>
          <p className="text-small text-ink-2">{t('manage.subtitle')}</p>
        </div>

        <Button type="button" size="sm" onClick={() => setCreateOpen(true)}>
          <PlusIcon className="size-4" />
          <span>{t('manage.addSeries')}</span>
        </Button>
      </div>

      {seriesList.length === 0 ? (
        <div className="flex flex-col items-start gap-3 py-8 text-start">
          <p className="text-small text-ink-2">{t('manage.empty')}</p>
          <Button type="button" size="sm" onClick={() => setCreateOpen(true)}>
            <PlusIcon className="size-4" />
            <span>{t('manage.addSeries')}</span>
          </Button>
        </div>
      ) : (
        <ul>
          {seriesList.map((series) => {
            const scheduleSummary =
              series.recurrence === 'weekly'
                ? `${series.days_of_week.map((d) => t(`days.${d}`)).join(', ')} · ${series.start_time.slice(0, 5)}`
                : `${series.starts_on ?? ''} · ${series.start_time.slice(0, 5)}`

            return (
              <li
                key={series.id}
                className={`flex flex-col gap-2 border-b border-line py-4 text-start last:border-b-0 ${series.is_active ? '' : 'opacity-70'}`}
              >
                <p className="text-meta text-ink-2">
                  <span className={series.is_active ? 'font-semibold text-ink' : ''}>
                    {series.is_active ? t('manage.active') : t('manage.inactive')}
                  </span>
                  {[
                    t(`topics.${series.topic}`),
                    series.audience !== 'everyone' ? t(`audiences.${series.audience}`) : null,
                    series.level !== 'all' ? t(`levels.${series.level}`) : null,
                  ]
                    .filter(Boolean)
                    .map((label) => ` · ${label}`)
                    .join('')}
                </p>
                <div>
                  <h3 className="text-name font-semibold leading-snug text-ink [overflow-wrap:anywhere]">
                    <bdi>{series.title}</bdi>
                  </h3>
                  {series.teacher_name && (
                    <p className="text-small text-ink-2">
                      <bdi>{series.teacher_name}</bdi>
                    </p>
                  )}
                </div>
                <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-meta text-ink-2">
                  <span className="inline-flex items-center gap-1">
                    <ClockIcon aria-hidden="true" className="size-3.5" />
                    <span>{scheduleSummary}</span>
                  </span>
                  <span>{t('duration', { minutes: series.duration_minutes })}</span>
                  {series.location_note && <bdi>{series.location_note}</bdi>}
                </p>
                <div className="flex items-center gap-1">
                  <Button asChild variant="secondary" size="sm">
                    <Link href={`/manage/lessons/${series.id}`}>
                      <FolderOpenIcon className="size-4" />
                      <span>{t('manage.manageSessions')}</span>
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t('manage.edit')}
                    title={t('manage.edit')}
                    onClick={() => setEditing(series)}
                  >
                    <PencilSimpleIcon />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={isPending}
                    aria-label={series.is_active ? t('manage.deactivate') : t('manage.reactivate')}
                    title={series.is_active ? t('manage.deactivate') : t('manage.reactivate')}
                    onClick={() => handleToggleActive(series)}
                  >
                    {series.is_active ? <PauseCircleIcon /> : <PlayCircleIcon />}
                  </Button>
                  <Button asChild variant="ghost" size="icon-sm">
                    <Link
                      href={`/lessons/${series.id}`}
                      aria-label={t('manage.viewPublic')}
                      title={t('manage.viewPublic')}
                    >
                      <ArrowSquareOutIcon />
                    </Link>
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader className="text-start">
            <DialogTitle>{t('manage.addSeries')}</DialogTitle>
          </DialogHeader>
          <LessonSeriesForm
            mosqueId={mosqueId}
            mosqueSlug={mosqueSlug}
            onSuccess={() => setCreateOpen(false)}
            onCancel={() => setCreateOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader className="text-start">
            <DialogTitle>{t('manage.editSeries')}</DialogTitle>
          </DialogHeader>
          {editing && (
            <LessonSeriesForm
              key={editing.id}
              mosqueId={mosqueId}
              mosqueSlug={mosqueSlug}
              initialSeries={editing}
              onSuccess={() => setEditing(null)}
              onCancel={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
