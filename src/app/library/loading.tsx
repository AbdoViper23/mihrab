import { PageHeader } from '@/components/shell/page-header'
import { Skeleton } from '@/components/ui/skeleton'

export default function LibraryLoading() {
  return (
    <>
      <PageHeader back />
      <div aria-busy="true" className="mx-auto w-full max-w-[935px] pt-3 md:pt-5">
        <Skeleton className="mx-4 mb-3 h-3.5 w-64" />
        <div className="flex gap-2 px-4">
          <Skeleton className="h-10 flex-1 rounded-[10px]" />
          <Skeleton className="size-10 rounded-[10px]" />
        </div>
        <div className="flex gap-2 overflow-hidden px-4 pt-3">
          {[64, 56, 72, 60, 52, 68].map((w, i) => (
            <Skeleton key={i} className="h-8 shrink-0 rounded-full" style={{ width: w }} />
          ))}
        </div>
        <ul className="grid grid-cols-2 gap-x-3 gap-y-5 px-4 pt-6 md:grid-cols-4 md:gap-x-4">
          {Array.from({ length: 8 }, (_, i) => (
            <li key={i}>
              <Skeleton className="aspect-video w-full rounded-[8px]" />
              <Skeleton className="mt-2 h-3 w-12" />
              <Skeleton className="mt-1.5 h-3.5 w-11/12" />
              <Skeleton className="mt-1.5 h-3 w-20" />
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}
