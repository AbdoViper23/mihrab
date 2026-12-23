'use client'

import { useState, type ReactNode } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

export type MemberTab = 'overview' | 'heatmap'

export interface CircleMemberTabsProps {
  initialTab?: string
  overview: ReactNode
  heatmapPanel?: ReactNode
}

/** Member view of a circle. The chat has its own screen (the card above the tabs). */
export function CircleMemberTabs({ initialTab, overview, heatmapPanel }: CircleMemberTabsProps) {
  const t = useTranslations('circles.detail.tabs')
  const dir = useLocale().startsWith('ar') ? 'rtl' : 'ltr'
  const hasHeatmap = Boolean(heatmapPanel)
  const [tab, setTab] = useState<MemberTab>(initialTab === 'heatmap' && hasHeatmap ? 'heatmap' : 'overview')

  if (!hasHeatmap) return <>{overview}</>

  return (
    <Tabs dir={dir} value={tab} onValueChange={(v) => setTab(v as MemberTab)} className="w-full gap-0">
      <TabsList className="sticky top-14 z-20 bg-background">
        <TabsTrigger value="overview" className="flex-1">
          {t('overview')}
        </TabsTrigger>
        <TabsTrigger value="heatmap" className="flex-1">
          {t('heatmap')}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="overview">{overview}</TabsContent>
      <TabsContent value="heatmap">{heatmapPanel}</TabsContent>
    </Tabs>
  )
}
