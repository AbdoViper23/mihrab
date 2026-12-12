import { Skeleton } from '@/components/ui/skeleton'

export default function ManageMosqueLoading() {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 py-4">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-4 w-52" />
      </div>
      <Skeleton className="h-10 w-80" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  )
}
