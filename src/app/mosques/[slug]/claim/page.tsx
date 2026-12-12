import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { AlertCircle } from 'lucide-react'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { getMosqueBySlug } from '@/core/mosques'
import { ClaimMosqueForm } from '@/features/mosques/components/claim-mosque-form'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

interface ClaimMosquePageProps {
  params: Promise<{ slug: string }>
}

export default async function ClaimMosquePage({ params }: ClaimMosquePageProps) {
  const { slug } = await params
  const t = await getTranslations('mosques')

  if (!isSupabaseConfigured()) {
    return (
      <section className="mx-auto flex w-full max-w-2xl flex-col gap-4 py-8">
        <Card>
          <CardHeader className="text-start">
            <CardTitle>{t('notConfigured.title')}</CardTitle>
            <CardDescription>{t('notConfigured.description')}</CardDescription>
          </CardHeader>
        </Card>
      </section>
    )
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/mosques/${slug}/claim`)}`)
  }

  const mosque = await getMosqueBySlug(supabase, slug)
  if (!mosque) {
    notFound()
  }

  if (mosque.status !== 'unclaimed') {
    return (
      <section className="mx-auto flex w-full max-w-2xl flex-col gap-4 py-6">
        <Card className="border-amber-300/70">
          <CardHeader className="text-start">
            <div className="flex items-center gap-2 text-amber-700">
              <AlertCircle className="size-5 shrink-0" />
              <CardTitle className="text-lg">{t('claim.alreadyClaimedTitle')}</CardTitle>
            </div>
            <CardDescription>{t('claim.alreadyClaimedDescription')}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline">
              <Link href={`/mosques/${mosque.slug}`}>{t('claim.backToMosque')}</Link>
            </Button>
          </CardContent>
        </Card>
      </section>
    )
  }

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col gap-6 py-4">
      <ClaimMosqueForm mosqueId={mosque.id} mosqueName={mosque.name} mosqueSlug={mosque.slug} />
    </section>
  )
}
