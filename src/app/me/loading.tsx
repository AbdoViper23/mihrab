import { Skeleton } from '@/components/ui/skeleton'

export default function MeLoading() {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 py-4">
      <Skeleton className="h-9 w-40" />
      <Skeleton className="h-44 w-full rounded-xl" />
      <Skeleton className="h-44 w-full rounded-xl" />
      <Skeleton className="h-36 w-full rounded-xl" />
    </div>
  )
}
