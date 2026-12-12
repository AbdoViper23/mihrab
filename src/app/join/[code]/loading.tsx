import { Skeleton } from '@/components/ui/skeleton'

export default function JoinCircleLoading() {
  return (
    <div className="mx-auto w-full max-w-md">
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  )
}
