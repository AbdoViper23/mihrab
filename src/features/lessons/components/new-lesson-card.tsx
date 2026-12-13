'use client'

import { useRouter } from 'next/navigation'
import { LessonSeriesForm } from '@/features/lessons/components/lesson-series-form'

interface NewLessonCardProps {
  mosqueId: string
  mosqueName: string
  mosqueSlug: string
}

/** The new-lesson form on its own page (the page header carries the title and back link). */
export function NewLessonCard({ mosqueId, mosqueName, mosqueSlug }: NewLessonCardProps) {
  const router = useRouter()

  return (
    <section className="flex flex-col gap-4">
      <p className="text-small text-ink-2">
        <bdi>{mosqueName}</bdi>
      </p>
      <LessonSeriesForm
        mosqueId={mosqueId}
        mosqueSlug={mosqueSlug}
        onSuccess={() => router.push(`/manage/mosques/${mosqueId}`)}
        onCancel={() => router.push(`/manage/mosques/${mosqueId}`)}
      />
    </section>
  )
}
