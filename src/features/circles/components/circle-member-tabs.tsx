'use client'

import { useState, type ReactNode } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import type { CircleType } from '@/core/circles'
import type { CircleMessageItem } from '@/core/circle-chat'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CircleChat } from './circle-chat'

export type MemberTab = 'overview' | 'chat' | 'heatmap'

export interface CircleMemberTabsProps {
  initialTab?: string
  circleId: string
  circleType: CircleType
  currentUserId: string
  initialMessages: CircleMessageItem[]
  overview: ReactNode
  heatmapPanel?: ReactNode
}

export function CircleMemberTabs({
  initialTab,
  circleId,
  circleType,
  currentUserId,
  initialMessages,
  overview,
  heatmapPanel,
}: CircleMemberTabsProps) {
  const t = useTranslations('circles.detail.tabs')
  const dir = useLocale().startsWith('ar') ? 'rtl' : 'ltr'
  const hasHeatmap = Boolean(heatmapPanel)
  const resolvedInitial: MemberTab =
    initialTab === 'chat'
      ? 'chat'
      : initialTab === 'heatmap' && hasHeatmap
        ? 'heatmap'
        : 'overview'
  const [tab, setTab] = useState<MemberTab>(resolvedInitial)

  return (
    <Tabs dir={dir} value={tab} onValueChange={(v) => setTab(v as MemberTab)} className="w-full gap-0">
      <TabsList className="sticky top-14 z-20 bg-background">
        <TabsTrigger value="overview" className="flex-1">
          {t('overview')}
        </TabsTrigger>
        <TabsTrigger value="chat" className="flex-1">
          {t('chat')}
        </TabsTrigger>
        {hasHeatmap && (
          <TabsTrigger value="heatmap" className="flex-1">
            {t('heatmap')}
          </TabsTrigger>
        )}
      </TabsList>

      <TabsContent value="overview">{overview}</TabsContent>

      <TabsContent value="chat">
        <CircleChat
          circleId={circleId}
          circleType={circleType}
          canSend={circleType === 'friends'}
          currentUserId={currentUserId}
          isStaff={false}
          initialMessages={initialMessages}
        />
      </TabsContent>

      {hasHeatmap && heatmapPanel && (
        <TabsContent value="heatmap">{heatmapPanel}</TabsContent>
      )}
    </Tabs>
  )
}
