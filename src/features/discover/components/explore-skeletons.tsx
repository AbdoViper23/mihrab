/** Placeholders with the geometry of Explore's sections. */
export function SuggestedSkeleton() {
  return (
    <div aria-hidden="true" className="pb-2">
      <div className="px-4 pb-2 pt-4">
        <span className="block h-4 w-40 animate-pulse rounded-full bg-muted" />
      </div>
      <div className="flex gap-2 overflow-hidden px-4 pb-1">
        {Array.from({ length: 4 }).map((_, i) => (
          <span key={i} className="h-[178px] w-[152px] shrink-0 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    </div>
  )
}

export function ResultsSkeleton() {
  return (
    <div aria-hidden="true" className="pb-4">
      <div className="flex items-baseline justify-between px-4 pb-1 pt-5">
        <span className="h-4 w-24 animate-pulse rounded-full bg-muted" />
        <span className="h-3 w-20 animate-pulse rounded-full bg-muted" />
      </div>
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex min-h-[68px] items-center gap-3 px-4 py-2">
          <span className="h-[52px] w-14 shrink-0 animate-pulse rounded-[8px] bg-muted" />
          <span className="flex flex-1 flex-col gap-1.5">
            <span className="h-3.5 w-3/4 animate-pulse rounded-full bg-muted" />
            <span className="h-3 w-1/2 animate-pulse rounded-full bg-muted" />
          </span>
        </div>
      ))}
    </div>
  )
}
