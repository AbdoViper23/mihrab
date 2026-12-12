'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Clock, ExternalLink, FolderOpen, Pencil, Plus, Power, PowerOff } from 'lucide-react'
import { toast } from 'sonner'
import type { LessonSeriesRow } from '@/core/mosques'
import { toggleLessonSeriesActiveAction } from '@/features/lessons/actions'
import { LessonSeriesForm } from '@/features/lessons/components/lesson-series-form'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-start">
          <h2 className="text-lg font-semibold text-foreground">{t('manage.title')}</h2>
          <p className="text-sm text-muted-foreground">{t('manage.subtitle')}</p>
        </div>

        <Button type="button" size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="size-4" />
          <span>{t('manage.addSeries')}</span>
        </Button>
      </div>

      {seriesList.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-start gap-3 py-8 text-start">
            <p className="text-sm text-muted-foreground">{t('manage.empty')}</p>
            <Button type="button" size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" />
              <span>{t('manage.addSeries')}</span>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {seriesList.map((series) => {
            const scheduleSummary =
              series.recurrence === 'weekly'
                ? `${series.days_of_week.map((d) => t(`days.${d}`)).join(', ')} · ${series.start_time.slice(0, 5)}`
                : `${series.starts_on ?? ''} · ${series.start_time.slice(0, 5)}`

            return (
              <Card key={series.id} className={series.is_active ? '' : 'opacity-70'}>
                <CardHeader className="gap-3 pb-3 text-start">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={series.is_active ? 'default' : 'outline'}>
                          {series.is_active ? t('manage.active') : t('manage.inactive')}
                        </Badge>
                        <Badge variant="secondary">{t(`topics.${series.topic}`)}</Badge>
                        {series.audience !== 'everyone' && (
                          <Badge variant="outline">{t(`audiences.${series.audience}`)}</Badge>
                        )}
                        {series.level !== 'all' && (
                          <Badge variant="outline">{t(`levels.${series.level}`)}</Badge>
                        )}
                      </div>
                      <CardTitle className="text-base">{series.title}</CardTitle>
                      {series.teacher_name && (
                        <CardDescription>{series.teacher_name}</CardDescription>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button asChild variant="secondary" size="sm">
                        <Link href={`/manage/lessons/${series.id}`}>
                          <FolderOpen className="size-4" />
                          <span>{t('manage.manageSessions')}</span>
                        </Link>
                      </Button>
                      <Button asChild variant="ghost" size="sm">
                        <Link href={`/lessons/${series.id}`}>
                          <ExternalLink className="size-4" />
                          <span>{t('manage.viewPublic')}</span>
                        </Link>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setEditing(series)}
                      >
                        <Pencil className="size-4" />
                        <span>{t('manage.edit')}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleToggleActive(series)}
                      >
                        {series.is_active ? (
                          <>
                            <PowerOff className="size-4" />
                            <span>{t('manage.deactivate')}</span>
                          </>
                        ) : (
                          <>
                            <Power className="size-4" />
                            <span>{t('manage.reactivate')}</span>
                          </>
                        )}
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="size-3.5 text-primary" />
                      <span>{scheduleSummary}</span>
                    </span>
                    <span>{t('duration', { minutes: series.duration_minutes })}</span>
                    {series.location_note && <span>{series.location_note}</span>}
                  </div>
                </CardHeader>
              </Card>
            )
          })}
        </div>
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
