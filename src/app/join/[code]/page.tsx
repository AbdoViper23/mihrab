import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { AlertCircle, Users } from 'lucide-react'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { getInvitePreview } from '@/core/circles'
import { AcceptInviteButton } from '@/features/circles/components/join-circle-card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default async function JoinCirclePage({
  params,
}: {
  params: Promise<{ code: string }>
}) {
  const { code } = await params
  const t = await getTranslations('circles')

  if (!isSupabaseConfigured()) {
    return (
      <Card className="mx-auto max-w-md">
        <CardHeader className="text-start">
          <CardTitle>{t('notConfigured.title')}</CardTitle>
          <CardDescription>{t('notConfigured.description')}</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const supabase = await createClient()
  const [
    preview,
    {
      data: { user },
    },
  ] = await Promise.all([
    getInvitePreview(supabase, code).catch(() => null),
    supabase.auth.getUser(),
  ])

  if (!preview) {
    return (
      <Card className="mx-auto max-w-md">
        <CardHeader className="text-start">
          <div className="flex items-center gap-2 text-destructive">
            <AlertCircle className="size-5" />
            <CardTitle className="text-lg">{t('join.invalidTitle')}</CardTitle>
          </div>
          <CardDescription>{t('join.invalidDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline" className="w-full">
            <Link href="/">{t('join.goHome')}</Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (preview.expired) {
    return (
      <Card className="mx-auto max-w-md">
        <CardHeader className="text-start">
          <div className="flex items-center gap-2 text-destructive">
            <AlertCircle className="size-5" />
            <CardTitle className="text-lg">{t('join.expiredTitle')}</CardTitle>
          </div>
          <CardDescription>{t('join.expiredDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline" className="w-full">
            <Link href="/">{t('join.goHome')}</Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (preview.used) {
    return (
      <Card className="mx-auto max-w-md">
        <CardHeader className="text-start">
          <div className="flex items-center gap-2 text-destructive">
            <AlertCircle className="size-5" />
            <CardTitle className="text-lg">{t('join.usedTitle')}</CardTitle>
          </div>
          <CardDescription>{t('join.usedDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline" className="w-full">
            <Link href="/">{t('join.goHome')}</Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  const nextParam = encodeURIComponent(`/join/${code}`)

  return (
    <Card className="mx-auto max-w-md">
      <CardHeader className="text-start">
        <div className="flex items-center gap-2 text-primary">
          <Users className="size-5" />
          <span className="text-xs font-semibold uppercase tracking-wide">
            {t('join.title')}
          </span>
        </div>
        <CardTitle className="mt-1 text-xl">{preview.circle_name}</CardTitle>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Badge variant="default">{t(`types.${preview.circle_type}`)}</Badge>
          <Badge variant="secondary">
            {t('join.asRole', { role: t(`roles.${preview.role}`) })}
          </Badge>
        </div>
        {preview.student_name && (
          <CardDescription className="pt-2 text-sm font-medium text-foreground">
            {t('join.forChild', { student: preview.student_name })}
          </CardDescription>
        )}
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        {user ? (
          <AcceptInviteButton code={code} />
        ) : (
          <>
            <p className="text-start text-sm text-muted-foreground">
              {t('join.signInPrompt')}
            </p>
            <Button asChild className="w-full">
              <Link href={`/login?next=${nextParam}`}>{t('join.signInButton')}</Link>
            </Button>
            <Button asChild variant="outline" className="w-full">
              <Link href={`/signup?next=${nextParam}`}>{t('join.signUpButton')}</Link>
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  )
}
