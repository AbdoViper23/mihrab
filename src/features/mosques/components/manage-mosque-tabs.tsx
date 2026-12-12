'use client'

import { useTranslations } from 'next-intl'
import type { LessonSeriesRow, MosqueAdminMember, MosqueRow, PostRow } from '@/core/mosques'
import { MosqueAdminsPanel } from '@/features/mosques/components/mosque-admins-panel'
import { MosqueInfoForm } from '@/features/mosques/components/mosque-info-form'
import { MosquePostsPanel } from '@/features/mosques/components/mosque-posts-panel'
import { LessonSeriesManager } from '@/features/lessons/components/lesson-series-manager'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

interface ManageMosqueTabsProps {
  mosque: MosqueRow
  seriesList: LessonSeriesRow[]
  posts: PostRow[]
  admins: MosqueAdminMember[]
  isOwner: boolean
}

export function ManageMosqueTabs({
  mosque,
  seriesList,
  posts,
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
        <MosquePostsPanel
          mosqueId={mosque.id}
          mosqueSlug={mosque.slug}
          mosqueTimezone={mosque.timezone}
          posts={posts}
        />
      </TabsContent>

      {isOwner && (
        <TabsContent value="admins" className="mt-4">
          <MosqueAdminsPanel mosqueId={mosque.id} admins={admins} isOwner={isOwner} />
        </TabsContent>
      )}
    </Tabs>
  )
}
