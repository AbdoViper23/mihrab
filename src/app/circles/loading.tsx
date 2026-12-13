import { PageHeader } from '@/components/shell/page-header'
import { Skeleton } from '@/components/ui/skeleton'
import { CircleColumn } from '@/features/circles/components/circle-ui'

export default function CirclesLoading() {
  return (
    <>
      <PageHeader title={<Skeleton className="h-5 w-24" />} />
      <CircleColumn className="flex flex-col gap-3 px-4 pt-4">
        <Skeleton className="h-20 w-full rounded-xl" />
        <Skeleton className="mt-3 h-5 w-36" />
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-32 w-full rounded-xl" />
        ))}
      </CircleColumn>
    </>
  )
}
