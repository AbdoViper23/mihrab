import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { BellSlashIcon } from '@phosphor-icons/react/dist/ssr'
import { createClient, isSupabaseConfigured, getSessionUser } from '@/lib/supabase/server'
import { listNotifications, type NotificationRow } from '@/core/notifications'
import {
  EMPTY_ACTIVITY_CONTEXT,
  getActivityContext,
  type ActivityContext,
} from '@/features/notifications/activity'
import { NotificationsList } from '@/features/notifications/components/notifications-list'
import { PageHeader } from '@/components/shell/page-header'
import { EmptyState } from '@/components/social/empty-state'

export async function generateMetadata() {
  const t = await getTranslations('notifications')
  return { title: t('activity') }
}

export default async function NotificationsPage() {
  const t = await getTranslations('notifications')

  if (!isSupabaseConfigured()) {
    return (
      <div className="mx-auto w-full max-w-[630px]">
        <PageHeader title={t('activity')} />
        <EmptyState
          icon={BellSlashIcon}
          title={t('notConfigured.title')}
          body={t('notConfigured.description')}
        />
      </div>
    )
  }

  const user = await getSessionUser()
  if (!user) {
    redirect('/login?next=/notifications')
  }

  const supabase = await createClient()
  let items: NotificationRow[] = []
  let context: ActivityContext = EMPTY_ACTIVITY_CONTEXT
  let loadFailed = false
  try {
    items = await listNotifications(supabase, { limit: 50 })
    context = await getActivityContext(supabase, items).catch(() => EMPTY_ACTIVITY_CONTEXT)
  } catch {
    loadFailed = true
  }

  return <NotificationsList initialItems={items} context={context} loadFailed={loadFailed} />
}
