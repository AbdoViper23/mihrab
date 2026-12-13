import { PageHeader } from '@/components/shell/page-header'
import { Skeleton } from '@/components/ui/skeleton'

export default function ManageMosqueLoading() {
  return (
    <>
      <PageHeader back="/manage" />
      <div aria-busy="true" className="mx-auto w-full max-w-[760px] pt-4 md:pt-6">
        <div className="flex items-center gap-3.5 px-4 pb-4">
          <Skeleton className="size-14 rounded-full" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-3 w-28" />
          </div>
        </div>
        <div className="flex h-11 shadow-[0_1px_0_var(--line)]">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="grid flex-1 place-items-center">
              <Skeleton className="h-3.5 w-14" />
            </span>
          ))}
        </div>
        <div className="flex flex-col gap-3 px-4 pt-5">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-3.5 w-72" />
          <Skeleton className="mt-3 h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      </div>
    </>
  )
}
