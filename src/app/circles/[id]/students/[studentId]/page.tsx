import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { ArrowLeft, BookOpen } from 'lucide-react'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { getCircle } from '@/core/circles'
import { getStudent } from '@/core/students'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default async function StudentDetailPage({
  params,
}: {
  params: Promise<{ id: string; studentId: string }>
}) {
  const { id, studentId } = await params
  const t = await getTranslations('circles')

  if (!isSupabaseConfigured()) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardHeader className="text-start">
          <CardTitle>{t('notConfigured.title')}</CardTitle>
          <CardDescription>{t('notConfigured.description')}</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/circles/${id}/students/${studentId}`)}`)
  }

  const [student, circleDetail] = await Promise.all([
    getStudent(supabase, id, studentId),
    getCircle(supabase, id, user.id),
  ])

  if (!student || !circleDetail) {
    notFound()
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2 text-start">
        <Button asChild variant="ghost" size="sm" className="-ms-2 w-fit text-muted-foreground">
          <Link href={`/circles/${id}`}>
            <ArrowLeft className="size-4 rtl:rotate-180" />
            <span>{t('studentPage.backToCircle')}</span>
          </Link>
        </Button>

        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          {student.display_name}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t('studentPage.inCircle', { circle: circleDetail.circle.name })}
        </p>
      </div>

      <Card>
        <CardContent className="flex items-center gap-3 py-8 text-start text-sm text-muted-foreground">
          <BookOpen className="size-5 shrink-0 text-primary" />
          <span>{t('studentPage.comingSoon')}</span>
        </CardContent>
      </Card>
    </div>
  )
}
