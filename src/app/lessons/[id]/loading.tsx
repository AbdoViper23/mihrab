import { PageHeader } from '@/components/shell/page-header'
import { Skeleton } from '@/components/ui/skeleton'

export default function LessonLoading() {
  return (
    <>
      <PageHeader back />
      <div aria-busy="true" className="mx-auto w-full max-w-[630px] md:pt-2">
        <div className="flex items-center gap-3 px-4 py-3">
          <Skeleton className="size-9 rounded-full" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="h-3 w-16" />
          </div>
          <Skeleton className="h-8 w-20 rounded-[8px]" />
        </div>
        <div className="md:px-4">
          <div className="aspect-video w-full animate-pulse bg-hero md:rounded-xl" />
        </div>
        <div className="flex flex-col gap-2.5 px-4 pt-5">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-6 w-4/5" />
          <Skeleton className="h-3.5 w-40" />
          <Skeleton className="mt-3 h-3.5 w-full" />
          <Skeleton className="h-3.5 w-11/12" />
        </div>
      </div>
    </>
  )
}
