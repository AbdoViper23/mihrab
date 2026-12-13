import { PageHeader } from '@/components/shell/page-header'
import { Skeleton } from '@/components/ui/skeleton'
import { MihrabArch } from '@/features/mosques/components/mihrab-arch'

const heroBar = 'rounded-full bg-ivory/10'

export default function MosqueLoading() {
  return (
    <>
      <PageHeader variant="dark" back />
      <div aria-busy="true">
        <div className="relative isolate overflow-hidden bg-hero pb-7">
          <div aria-hidden="true" className="absolute inset-x-0 top-0 -z-10 h-[236px] bg-gradient-to-b from-hero-2 to-hero" />
          <MihrabArch width={248} className="absolute inset-x-0 top-1 mx-auto" />
          <div className="relative flex flex-col items-center px-4 pt-28">
            <span className="inline-grid rounded-full bg-gold/40 p-1.5">
              <span className="block size-24 animate-pulse rounded-full bg-hero-3 shadow-[0_0_0_3px_var(--hero)]" />
            </span>
            <span className={`mt-4 h-5 w-48 animate-pulse ${heroBar}`} />
            <span className={`mt-2 h-3.5 w-32 animate-pulse ${heroBar}`} />
            <div className="mt-5 flex gap-10">
              {[0, 1, 2].map((i) => (
                <span key={i} className="flex flex-col items-center gap-1.5">
                  <span className={`h-4 w-8 animate-pulse ${heroBar}`} />
                  <span className={`h-3 w-14 animate-pulse ${heroBar}`} />
                </span>
              ))}
            </div>
            <div className="mt-5 flex w-full max-w-[320px] gap-2">
              <span className="h-11 flex-1 animate-pulse rounded-full bg-gold/30" />
              <span className="size-11 animate-pulse rounded-full bg-hero-3" />
              <span className="size-11 animate-pulse rounded-full bg-hero-3" />
            </div>
            <span className={`mt-4 h-3.5 w-64 animate-pulse ${heroBar}`} />
            <span className={`mt-2 h-3.5 w-52 animate-pulse ${heroBar}`} />
          </div>
        </div>
        <div className="flex h-11 shadow-[0_1px_0_var(--line)]">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="grid flex-1 place-items-center">
              <Skeleton className="h-3.5 w-16" />
            </span>
          ))}
        </div>
        <div className="mx-auto flex max-w-[935px] flex-col gap-4 px-4 pt-5">
          <Skeleton className="h-4 w-24" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="h-3 w-10" />
              <Skeleton className="h-3 w-10" />
              <Skeleton className="h-4 flex-1" />
            </div>
          ))}
        </div>
      </div>
    </>
  )
}
