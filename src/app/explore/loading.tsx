import { ResultsSkeleton, SuggestedSkeleton } from '@/features/discover/components/explore-skeletons'

export default function ExploreLoading() {
  return (
    <div aria-busy="true">
      <div
        data-bleed=""
        className="sticky top-0 z-30 flex h-14 items-center bg-background px-4 shadow-[0_1px_0_var(--line)]"
      >
        <span className="mx-auto h-10 w-full max-w-[630px] animate-pulse rounded-[10px] bg-muted" />
      </div>
      <div className="mx-auto w-full max-w-[630px] pt-2 md:pt-4">
        <div className="grid grid-cols-2 gap-2 px-4 pb-3 pt-1">
          <span className="h-[92px] animate-pulse rounded-xl bg-muted" />
          <span className="h-[92px] animate-pulse rounded-xl bg-muted" />
        </div>
        {Array.from({ length: 3 }).map((_, row) => (
          <div key={row} className="flex gap-2 overflow-hidden px-4 pb-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <span key={i} className="h-[34px] w-20 shrink-0 animate-pulse rounded-full bg-muted" />
            ))}
          </div>
        ))}
        <SuggestedSkeleton />
        <ResultsSkeleton />
      </div>
    </div>
  )
}
