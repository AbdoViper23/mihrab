import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { ArrowLeft } from 'lucide-react'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { getManagedMosques } from '@/core/mosques'
import { NewCircleForm } from '@/features/circles/components/new-circle-form'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default async function NewCirclePage() {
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
    redirect('/login?next=/circles/new')
  }

  const managed = await getManagedMosques(supabase, user.id)
  const mosqueOptions = managed.map((item) => ({
    id: item.mosque.id,
    name: item.mosque.name,
  }))

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <div className="flex flex-col gap-2 text-start">
        <Button asChild variant="ghost" size="sm" className="-ms-2 w-fit text-muted-foreground">
          <Link href="/circles">
            <ArrowLeft className="size-4 rtl:rotate-180" />
            <span>{t('new.backToCircles')}</span>
          </Link>
        </Button>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">{t('new.title')}</h1>
        <p className="text-sm text-muted-foreground">{t('new.subtitle')}</p>
      </div>

      <NewCircleForm managedMosques={mosqueOptions} />
    </div>
  )
}
