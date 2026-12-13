import { PageHeader } from '@/components/shell/page-header'
import { Skeleton } from '@/components/ui/skeleton'
import { CircleColumn } from '@/features/circles/components/circle-ui'

export default function NewCircleLoading() {
  return (
    <>
      <PageHeader back="/circles" title={<Skeleton className="h-5 w-28" />} />
      <CircleColumn className="flex flex-col gap-3 px-4 pt-5">
        <Skeleton className="h-1 w-full rounded-full" />
        <Skeleton className="mt-2 h-7 w-56" />
        <Skeleton className="h-4 w-72 max-w-full" />
        <Skeleton className="mt-2 h-48 w-full rounded-2xl" />
        <Skeleton className="h-48 w-full rounded-2xl" />
      </CircleColumn>
    </>
  )
}
