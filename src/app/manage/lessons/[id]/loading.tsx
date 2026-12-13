import { PageHeader } from '@/components/shell/page-header'
import { Skeleton } from '@/components/ui/skeleton'

export default function ManageLessonLoading() {
  return (
    <>
      <PageHeader back="/manage" />
      <div aria-busy="true" className="mx-auto flex w-full max-w-[760px] flex-col gap-3 px-4 pt-4 md:pt-6">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-7 w-72" />
        <Skeleton className="h-3.5 w-40" />
        <Skeleton className="mt-6 h-5 w-44" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    </>
  )
}
