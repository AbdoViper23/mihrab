'use client'

import { useTranslations } from 'next-intl'
import type { LessonSeriesRow, MosqueAdminMember, MosqueRow } from '@/core/mosques'
import { MosqueAdminsPanel } from '@/features/mosques/components/mosque-admins-panel'
import { MosqueInfoForm } from '@/features/mosques/components/mosque-info-form'
import { LessonSeriesManager } from '@/features/lessons/components/lesson-series-manager'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

interface ManageMosqueTabsProps {
  mosque: MosqueRow
  seriesList: LessonSeriesRow[]
  admins: MosqueAdminMember[]
  isOwner: boolean
}

export function ManageMosqueTabs({
  mosque,
  seriesList,
  admins,
  isOwner,
}: ManageMosqueTabsProps) {
  const t = useTranslations('mosques')

  return (
    <Tabs defaultValue="lessons" className="w-full">
      <TabsList className="w-full justify-start overflow-x-auto">
        <TabsTrigger value="info">{t('manage.tabs.info')}</TabsTrigger>
        <TabsTrigger value="lessons">{t('manage.tabs.lessons')}</TabsTrigger>
        <TabsTrigger value="posts">{t('manage.tabs.posts')}</TabsTrigger>
        {isOwner && <TabsTrigger value="admins">{t('manage.tabs.admins')}</TabsTrigger>}
      </TabsList>

      <TabsContent value="info" className="mt-4">
        <MosqueInfoForm mosque={mosque} />
      </TabsContent>

      <TabsContent value="lessons" className="mt-4">
        <LessonSeriesManager
          mosqueId={mosque.id}
          mosqueSlug={mosque.slug}
          seriesList={seriesList}
        />
      </TabsContent>

      <TabsContent value="posts" className="mt-4">
        <Card>
          <CardHeader className="text-start">
            <CardTitle className="text-lg">{t('manage.posts.title')}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{t('manage.posts.comingSoon')}</p>
          </CardContent>
        </Card>
      </TabsContent>

      {isOwner && (
        <TabsContent value="admins" className="mt-4">
          <MosqueAdminsPanel mosqueId={mosque.id} admins={admins} isOwner={isOwner} />
        </TabsContent>
      )}
    </Tabs>
  )
}
