import { PageHeader } from '@/components/shell/page-header'
import { Skeleton } from '@/components/ui/skeleton'
import { CircleColumn } from '@/features/circles/components/circle-ui'

export default function StudentDetailLoading() {
  return (
    <>
      <PageHeader back title={<Skeleton className="h-5 w-28" />} />
      <CircleColumn>
        <div className="flex items-center gap-4 px-4 pt-5">
          <Skeleton className="size-[72px] shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-6 w-36" />
            <Skeleton className="h-4 w-52 max-w-full" />
          </div>
        </div>
        <Skeleton className="mx-4 mt-4 h-16 rounded-xl" />
        <Skeleton className="mt-5 h-11 w-full rounded-none" />
        <div className="flex flex-col gap-4 px-4 pt-5">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="ms-8 h-24 rounded-xl" />
          ))}
        </div>
      </CircleColumn>
    </>
  )
}
