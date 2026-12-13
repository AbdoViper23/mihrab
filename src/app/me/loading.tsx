import { getTranslations } from 'next-intl/server'
import { PageHeader } from '@/components/shell/page-header'
import { Skeleton } from '@/components/ui/skeleton'

function RowSkeleton() {
  return (
    <div className="flex min-h-14 items-center gap-3 px-4 py-2">
      <Skeleton className="size-11 shrink-0 rounded-full" />
      <div className="flex-1">
        <Skeleton className="h-3.5 w-40" />
        <Skeleton className="mt-2 h-3 w-24" />
      </div>
    </div>
  )
}

export default async function MeLoading() {
  const t = await getTranslations('pages.meScreen')
  return (
    <div className="mx-auto w-full max-w-[630px]" aria-busy="true">
      <PageHeader title={t('title')} />
      <div className="flex items-center gap-4 px-4 pb-1 pt-2">
        <Skeleton className="size-[86px] shrink-0 rounded-full" />
        <div className="flex-1">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="mt-2 h-3.5 w-48" />
          <Skeleton className="mt-2 h-3.5 w-20" />
        </div>
      </div>
      <div className="px-4 pb-2 pt-5">
        <Skeleton className="h-4 w-40" />
      </div>
      <RowSkeleton />
      <RowSkeleton />
      <RowSkeleton />
      <div className="px-4 pb-2 pt-5">
        <Skeleton className="h-4 w-28" />
      </div>
      <RowSkeleton />
    </div>
  )
}
