import { PageHeader } from '@/components/shell/page-header'
import { Skeleton } from '@/components/ui/skeleton'
import { CircleColumn } from '@/features/circles/components/circle-ui'

export default function CircleDetailLoading() {
  return (
    <>
      <PageHeader back="/circles" title={<Skeleton className="h-5 w-40" />} />
      <CircleColumn>
        <div className="flex items-center gap-4 px-4 pt-5">
          <Skeleton className="size-20 shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-6 w-48 max-w-full" />
            <Skeleton className="h-6 w-32" />
          </div>
        </div>
        <div className="flex flex-col gap-2 px-4 pt-4">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 w-full" />
        </div>
        <Skeleton className="mt-6 h-11 w-full rounded-none" />
        <div className="flex flex-col gap-3 px-4 pt-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      </CircleColumn>
    </>
  )
}
