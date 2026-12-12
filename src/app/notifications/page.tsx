import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { listNotifications } from '@/core/notifications'
import { NotificationsList } from '@/features/notifications/components/notifications-list'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default async function NotificationsPage() {
  const t = await getTranslations('notifications')

  if (!isSupabaseConfigured()) {
    return (
      <section className="mx-auto flex w-full max-w-3xl flex-col gap-4 py-8">
        <Card>
          <CardHeader className="text-start">
            <CardTitle>{t('notConfigured.title')}</CardTitle>
            <CardDescription>{t('notConfigured.description')}</CardDescription>
          </CardHeader>
        </Card>
      </section>
    )
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login?next=/notifications')
  }

  const items = await listNotifications(supabase, { limit: 50 })

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-4">
      <NotificationsList initialItems={items} />
    </section>
  )
}
