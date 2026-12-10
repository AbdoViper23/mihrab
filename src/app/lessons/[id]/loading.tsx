import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

export default function LessonLoading() {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 py-4">
      <Card>
        <CardHeader className="gap-3">
          <div className="flex gap-2">
            <Skeleton className="h-5 w-16" />
            <Skeleton className="h-5 w-20" />
          </div>
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </CardHeader>
      </Card>

      <Card>
        <CardContent className="flex flex-col gap-2.5 py-5">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-col gap-3 py-5">
          <Skeleton className="h-6 w-1/3" />
          <Skeleton className="aspect-video w-full rounded-md" />
        </CardContent>
      </Card>
    </div>
  )
}
