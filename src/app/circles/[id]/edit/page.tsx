import { notFound, redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/ssr'
import { createClient, getSessionUser, isSupabaseConfigured } from '@/lib/supabase/server'
import { getCircle, parseLearningSettings } from '@/core/circles'
import { readHeatmapSettings } from '@/core/heatmap'
import { PageHeader } from '@/components/shell/page-header'
import { EmptyState } from '@/components/social/empty-state'
import { CircleColumn } from '@/features/circles/components/circle-ui'
import { EditCircleForm } from '@/features/circles/components/edit-circle-form'
import { readFriendsChat } from '@/features/circles/settings'

export default async function EditCirclePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const t = await getTranslations('circles')

  if (!isSupabaseConfigured()) {
    return (
      <>
        <PageHeader back={`/circles/${id}`} />
        <EmptyState
          icon={WarningCircleIcon}
          title={t('notConfigured.title')}
          body={t('notConfigured.description')}
        />
      </>
    )
  }

  const user = await getSessionUser()
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/circles/${id}/edit`)}`)
  }

  const supabase = await createClient()
  const detail = await getCircle(supabase, id, user.id)
  if (!detail) {
    notFound()
  }
  // Only staff (owner or teacher) can edit; everyone else goes back to the circle.
  if (!detail.isStaff) {
    redirect(`/circles/${id}`)
  }

  const { circle } = detail
  const learning = parseLearningSettings(circle.settings)
  const heatmap = readHeatmapSettings(circle.settings)

  return (
    <>
      <PageHeader back={`/circles/${id}`} title={t('edit.title')} />
      <CircleColumn>
        <EditCircleForm
          circleId={circle.id}
          type={circle.type}
          canDelete={detail.myRole === 'owner'}
          initial={{
            name: circle.name,
            description: circle.description ?? '',
            attendance: learning.attendance,
            progress: learning.progress,
            grades: learning.grades,
            parentNotes: learning.parent_notes,
            chat: readFriendsChat(circle.settings),
            heatmap: heatmap.enabled,
            heatmapGoal: heatmap.goal ?? '',
          }}
        />
      </CircleColumn>
    </>
  )
}
