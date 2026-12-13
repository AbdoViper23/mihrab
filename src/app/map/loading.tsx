/** Same geometry as MapExplorer: full-screen map with the floating search and city chips. */
export default function MapLoading() {
  return (
    <div
      data-bleed=""
      aria-busy="true"
      className="fixed inset-x-0 top-0 bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))] z-10 animate-pulse bg-[#eceef1] md:start-[72px] md:bottom-0 lg:start-[244px]"
    >
      <div className="mx-auto flex max-w-[584px] flex-col gap-2 px-3 pt-[calc(env(safe-area-inset-top)+12px)]">
        <div className="flex gap-2">
          <span className="size-11 shrink-0 rounded-full bg-background md:hidden" />
          <span className="h-11 flex-1 rounded-full bg-background" />
        </div>
        <div className="flex gap-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <span key={i} className="h-[34px] w-20 rounded-full bg-background" />
          ))}
        </div>
      </div>
      <span className="absolute bottom-9 end-3 h-11 w-32 rounded-full bg-background" />
    </div>
  )
}
