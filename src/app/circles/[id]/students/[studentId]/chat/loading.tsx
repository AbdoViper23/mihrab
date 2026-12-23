import { Skeleton } from '@/components/ui/skeleton'

/** Chat skeleton: header + a few bubbles, covering the tab bar like the real screen. */
export default function ChatLoading() {
  return (
    <div className="fixed inset-x-0 top-0 z-50 flex h-dvh flex-col bg-background md:start-[72px] lg:start-[244px]">
      <div className="mx-auto flex h-16 w-full max-w-3xl items-center gap-3 border-b border-line px-3">
        <Skeleton className="size-9 rounded-full" />
        <Skeleton className="size-[42px] rounded-full" />
        <div className="flex flex-1 flex-col gap-1.5">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-24" />
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-end gap-3 p-4">
        <Skeleton className="h-12 w-3/5 rounded-[20px]" />
        <Skeleton className="ms-auto h-12 w-1/2 rounded-[20px]" />
        <Skeleton className="h-16 w-2/3 rounded-[20px]" />
      </div>
      <div className="mx-auto w-full max-w-3xl border-t border-line p-3">
        <Skeleton className="h-12 w-full rounded-[24px]" />
      </div>
    </div>
  )
}
