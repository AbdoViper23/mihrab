import { Skeleton } from '@/components/ui/skeleton'

export default function MapLoading() {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <Skeleton className="h-7 w-40" />
        <div className="flex gap-2">
          <Skeleton className="h-8 w-16" />
          <Skeleton className="h-8 w-24" />
        </div>
      </div>
      <Skeleton className="h-[calc(100dvh-14rem)] min-h-[400px] w-full rounded-xl md:h-[calc(100dvh-11rem)]" />
      <Skeleton className="h-9 w-full rounded-lg" />
    </div>
  )
}
