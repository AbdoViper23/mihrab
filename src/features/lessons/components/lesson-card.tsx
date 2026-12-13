'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { CaretRightIcon, ClockIcon, MapPinIcon, UserIcon } from '@phosphor-icons/react'
import type { SearchLessonsRow } from '@/core/lessons'
import { nextOccurrences } from '@/core/schedule'
import { OccurrenceTime } from '@/features/lessons/components/occurrence-display'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export interface LessonCardProps {
  lesson: SearchLessonsRow
}

export function LessonCard({ lesson }: LessonCardProps) {
  const t = useTranslations('lessons')

  const [nextDate] = nextOccurrences(
    {
      recurrence: lesson.recurrence,
      days_of_week: lesson.days_of_week,
      start_time: lesson.start_time,
      starts_on: lesson.starts_on,
      ends_on: lesson.ends_on,
    },
    lesson.mosque_timezone,
    { count: 1 },
  )

  return (
    <Card className="flex flex-col transition-colors hover:border-primary/35">
      <CardHeader className="pb-3 text-start">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="default">{t(`topics.${lesson.topic}`)}</Badge>
            {lesson.audience !== 'everyone' && (
              <Badge variant="secondary">{t(`audiences.${lesson.audience}`)}</Badge>
            )}
            {lesson.level !== 'all' && (
              <Badge variant="outline">{t(`levels.${lesson.level}`)}</Badge>
            )}
          </div>
          {lesson.distance_km != null && (
            <span className="text-xs font-medium text-muted-foreground">
              {t('distanceKm', { km: lesson.distance_km.toFixed(1) })}
            </span>
          )}
        </div>

        <CardTitle className="mt-1.5 text-base leading-snug">
          <Link
            href={`/lessons/${lesson.series_id}`}
            className="group inline-flex items-center gap-1 text-foreground hover:text-primary"
          >
            <span>{lesson.title}</span>
            <CaretRightIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:text-primary rtl:rotate-180" />
          </Link>
        </CardTitle>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-2 text-sm text-muted-foreground">
        {lesson.teacher_name && (
          <div className="flex items-center gap-2">
            <UserIcon className="size-4 shrink-0 text-primary/80" />
            <span>{lesson.teacher_name}</span>
          </div>
        )}

        <div className="flex items-center gap-2">
          <MapPinIcon className="size-4 shrink-0 text-primary/80" />
          <Link
            href={`/mosques/${lesson.mosque_slug}`}
            className="truncate hover:text-primary hover:underline"
          >
            {lesson.mosque_name}
          </Link>
        </div>

        {nextDate && (
          <div className="mt-auto flex items-start gap-2 rounded-xl bg-secondary/70 px-3 py-2 font-medium text-foreground">
            <ClockIcon className="mt-0.5 size-4 shrink-0 text-primary" />
            <OccurrenceTime
              isoDate={nextDate.toISOString()}
              mosqueTimezone={lesson.mosque_timezone}
            />
          </div>
        )}
      </CardContent>
    </Card>
  )
}
