import { getTranslations } from 'next-intl/server'
import { PageHeader } from '@/components/shell/page-header'
import { Skeleton } from '@/components/ui/skeleton'

function RowSkeleton({ thumb }: { thumb?: boolean }) {
  return (
    <div className="grid grid-cols-[40px_minmax(0,1fr)_auto] gap-x-3 border-b border-line px-4 py-3">
      <div className="flex justify-end pt-1">
        <Skeleton className="size-6 rounded-[6px]" />
      </div>
      <div>
        <Skeleton className="size-8 rounded-full" />
        <Skeleton className="mt-2.5 h-3.5 w-[85%]" />
        <Skeleton className="mt-2 h-3.5 w-1/2" />
      </div>
      <div>{thumb && <Skeleton className="size-14 rounded-[8px]" />}</div>
    </div>
  )
}

export default async function NotificationsLoading() {
  const t = await getTranslations('notifications')
  return (
    <div className="mx-auto w-full max-w-[630px]" aria-busy="true">
      <PageHeader title={t('activity')} />
      <div className="px-4 pb-1.5 pt-4">
        <Skeleton className="h-4 w-14" />
      </div>
      <RowSkeleton thumb />
      <RowSkeleton />
      <RowSkeleton />
      <RowSkeleton thumb />
      <RowSkeleton />
    </div>
  )
}
