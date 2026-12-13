/**
 * Fallback for any route without its own loading state (and the first paint of Home).
 * Neutral on purpose: a top-bar placeholder ([data-bleed] keeps <main>'s padding from
 * jumping) and a centred column of content placeholders.
 */
export default function Loading() {
  return (
    <div aria-busy="true">
      <div
        data-bleed=""
        className="sticky top-0 z-30 flex h-14 items-center gap-3 bg-background px-4 shadow-[0_1px_0_var(--line)] md:hidden"
      >
        <span className="size-7 animate-pulse rounded-full bg-muted" />
        <span className="h-4 w-28 animate-pulse rounded-full bg-muted" />
      </div>
      <div className="mx-auto flex w-full max-w-[630px] flex-col gap-4 px-4 pt-5 md:pt-8">
        <span className="h-5 w-1/3 animate-pulse rounded-full bg-muted" />
        <span className="aspect-video w-full animate-pulse rounded-xl bg-muted" />
        <span className="h-3 w-4/5 animate-pulse rounded-full bg-muted" />
        <span className="h-3 w-1/2 animate-pulse rounded-full bg-muted" />
      </div>
    </div>
  )
}
