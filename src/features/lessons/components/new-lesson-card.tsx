'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ArrowLeft } from 'lucide-react'
import { LessonSeriesForm } from '@/features/lessons/components/lesson-series-form'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

interface NewLessonCardProps {
  mosqueId: string
  mosqueName: string
  mosqueSlug: string
}

export function NewLessonCard({ mosqueId, mosqueName, mosqueSlug }: NewLessonCardProps) {
  const router = useRouter()
  const t = useTranslations('lessons')

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Button asChild variant="ghost" size="sm">
          <Link href={`/manage/mosques/${mosqueId}`}>
            <ArrowLeft className="size-4 rtl:rotate-180" />
            <span>{t('manage.backToMosque')}</span>
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader className="text-start">
          <CardTitle className="text-xl">{t('manage.addSeries')}</CardTitle>
          <CardDescription>{mosqueName}</CardDescription>
        </CardHeader>
        <CardContent>
          <LessonSeriesForm
            mosqueId={mosqueId}
            mosqueSlug={mosqueSlug}
            onSuccess={() => router.push(`/manage/mosques/${mosqueId}`)}
            onCancel={() => router.push(`/manage/mosques/${mosqueId}`)}
          />
        </CardContent>
      </Card>
    </div>
  )
}
