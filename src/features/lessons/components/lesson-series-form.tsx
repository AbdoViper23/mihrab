'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import type { LessonSeriesRow } from '@/core/mosques'
import {
  LESSON_AUDIENCES,
  LESSON_LEVELS,
  LESSON_RECURRENCES,
  LESSON_TOPICS,
  type LessonSeriesInput,
} from '@/core/schemas/lessons'
import {
  createLessonSeriesAction,
  updateLessonSeriesAction,
} from '@/features/lessons/actions'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

interface LessonSeriesFormProps {
  mosqueId: string
  mosqueSlug: string
  initialSeries?: LessonSeriesRow
  onSuccess?: (series: LessonSeriesRow) => void
  onCancel?: () => void
}

const DAY_NUMBERS = [0, 1, 2, 3, 4, 5, 6] as const

function toTimeInput(value: string | undefined): string {
  if (!value) return '19:30'
  return value.slice(0, 5)
}

export function LessonSeriesForm({
  mosqueId,
  mosqueSlug,
  initialSeries,
  onSuccess,
  onCancel,
}: LessonSeriesFormProps) {
  const router = useRouter()
  const t = useTranslations('lessons')
  const [isPending, startTransition] = useTransition()

  const [title, setTitle] = useState(initialSeries?.title ?? '')
  const [teacherName, setTeacherName] = useState(initialSeries?.teacher_name ?? '')
  const [description, setDescription] = useState(initialSeries?.description ?? '')
  const [topic, setTopic] = useState<LessonSeriesInput['topic']>(
    initialSeries?.topic ?? 'general',
  )
  const [audience, setAudience] = useState<LessonSeriesInput['audience']>(
    initialSeries?.audience ?? 'everyone',
  )
  const [level, setLevel] = useState<LessonSeriesInput['level']>(initialSeries?.level ?? 'all')
  const [recurrence, setRecurrence] = useState<LessonSeriesInput['recurrence']>(
    initialSeries?.recurrence ?? 'weekly',
  )
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>(initialSeries?.days_of_week ?? [4])
  const [startTime, setStartTime] = useState(toTimeInput(initialSeries?.start_time))
  const [durationMinutes, setDurationMinutes] = useState(
    String(initialSeries?.duration_minutes ?? 60),
  )
  const [startsOn, setStartsOn] = useState(initialSeries?.starts_on ?? '')
  const [endsOn, setEndsOn] = useState(initialSeries?.ends_on ?? '')
  const [locationNote, setLocationNote] = useState(initialSeries?.location_note ?? '')

  function toggleDay(day: number) {
    setDaysOfWeek((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b),
    )
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    const duration = Number(durationMinutes)
    const payload: LessonSeriesInput = {
      title,
      teacher_name: teacherName,
      description,
      topic,
      audience,
      level,
      recurrence,
      days_of_week: recurrence === 'weekly' ? daysOfWeek : [],
      start_time: startTime,
      duration_minutes: Number.isFinite(duration) ? duration : 60,
      starts_on: startsOn || undefined,
      ends_on: recurrence === 'weekly' && endsOn ? endsOn : undefined,
      location_note: locationNote,
    }

    startTransition(async () => {
      const res = initialSeries
        ? await updateLessonSeriesAction(initialSeries.id, mosqueId, mosqueSlug, payload)
        : await createLessonSeriesAction(mosqueId, mosqueSlug, payload)

      if (!res.ok) {
        toast.error(res.error)
        return
      }

      toast.success(initialSeries ? t('manage.updated') : t('manage.created'))
      router.refresh()
      onSuccess?.(res.data)
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="series-title">{t('manage.fields.title')} *</Label>
          <Input
            id="series-title"
            required
            minLength={2}
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('manage.fields.titlePlaceholder')}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="series-teacher">{t('manage.fields.teacherName')}</Label>
          <Input
            id="series-teacher"
            value={teacherName}
            onChange={(e) => setTeacherName(e.target.value)}
            placeholder={t('manage.fields.teacherNamePlaceholder')}
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <Label>{t('manage.fields.topic')}</Label>
          <Select value={topic} onValueChange={(v) => setTopic(v as LessonSeriesInput['topic'])}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LESSON_TOPICS.map((item) => (
                <SelectItem key={item} value={item}>
                  {t(`topics.${item}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>{t('manage.fields.audience')}</Label>
          <Select
            value={audience}
            onValueChange={(v) => setAudience(v as LessonSeriesInput['audience'])}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LESSON_AUDIENCES.map((item) => (
                <SelectItem key={item} value={item}>
                  {t(`audiences.${item}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>{t('manage.fields.level')}</Label>
          <Select value={level} onValueChange={(v) => setLevel(v as LessonSeriesInput['level'])}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LESSON_LEVELS.map((item) => (
                <SelectItem key={item} value={item}>
                  {t(`levels.${item}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <Label>{t('manage.fields.recurrence')}</Label>
          <Select
            value={recurrence}
            onValueChange={(v) => setRecurrence(v as LessonSeriesInput['recurrence'])}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LESSON_RECURRENCES.map((item) => (
                <SelectItem key={item} value={item}>
                  {t(`recurrence.${item}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="series-time">{t('manage.fields.startTime')} *</Label>
          <Input
            id="series-time"
            type="time"
            required
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="series-duration">{t('manage.fields.durationMinutes')} *</Label>
          <Input
            id="series-duration"
            type="number"
            min={5}
            max={600}
            required
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(e.target.value)}
          />
        </div>
      </div>

      {recurrence === 'weekly' ? (
        <>
          <div className="flex flex-col gap-2">
            <Label>{t('manage.fields.daysOfWeek')} *</Label>
            <div className="flex flex-wrap gap-2">
              {DAY_NUMBERS.map((day) => {
                const checked = daysOfWeek.includes(day)
                return (
                  <label
                    key={day}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors ${
                      checked
                        ? 'border-primary bg-primary/10 font-medium text-primary'
                        : 'border-border bg-card text-foreground'
                    }`}
                  >
                    <Checkbox checked={checked} onCheckedChange={() => toggleDay(day)} />
                    <span>{t(`days.${day}`)}</span>
                  </label>
                )
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="series-starts-on">{t('manage.fields.startsOn')}</Label>
              <Input
                id="series-starts-on"
                type="date"
                value={startsOn}
                onChange={(e) => setStartsOn(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="series-ends-on">{t('manage.fields.endsOn')}</Label>
              <Input
                id="series-ends-on"
                type="date"
                value={endsOn}
                onChange={(e) => setEndsOn(e.target.value)}
              />
            </div>
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="series-once-date">{t('manage.fields.date')} *</Label>
          <Input
            id="series-once-date"
            type="date"
            required
            value={startsOn}
            onChange={(e) => setStartsOn(e.target.value)}
          />
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="series-location-note">{t('manage.fields.locationNote')}</Label>
        <Input
          id="series-location-note"
          value={locationNote}
          onChange={(e) => setLocationNote(e.target.value)}
          placeholder={t('manage.fields.locationNotePlaceholder')}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="series-description">{t('manage.fields.description')}</Label>
        <Textarea
          id="series-description"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t('manage.fields.descriptionPlaceholder')}
        />
      </div>

      <div className="flex flex-wrap justify-end gap-2 pt-2">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={isPending}>
            {t('manage.cancel')}
          </Button>
        )}
        <Button type="submit" disabled={isPending}>
          {isPending
            ? t('manage.saving')
            : initialSeries
              ? t('manage.save')
              : t('manage.create')}
        </Button>
      </div>
    </form>
  )
}
