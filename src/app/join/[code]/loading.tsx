import { PageHeader } from '@/components/shell/page-header'
import { Skeleton } from '@/components/ui/skeleton'

export default function JoinCircleLoading() {
  return (
    <>
      <PageHeader title={<Skeleton className="h-5 w-24" />} />
      <div className="mx-auto w-full max-w-md px-4 py-8">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-line px-6 py-8">
          <Skeleton className="size-24 rounded-full" />
          <Skeleton className="mt-2 h-4 w-36" />
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-6 w-40 rounded-full" />
          <Skeleton className="mt-4 h-11 w-full" />
        </div>
      </div>
    </>
  )
}
