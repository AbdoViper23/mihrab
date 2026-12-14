import { PageHeader } from '@/components/shell/page-header'
import { Skeleton } from '@/components/ui/skeleton'
import { CircleColumn } from '@/features/circles/components/circle-ui'

export default function EditCircleLoading() {
  return (
    <>
      <PageHeader back={true} title={<Skeleton className="h-5 w-28" />} />
      <CircleColumn className="flex flex-col gap-3 px-4 pt-6">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-11 w-full rounded-[10px]" />
        <Skeleton className="h-24 w-full rounded-[10px]" />
        <Skeleton className="mt-4 h-6 w-40" />
        <Skeleton className="h-48 w-full rounded-2xl" />
      </CircleColumn>
    </>
  )
}
