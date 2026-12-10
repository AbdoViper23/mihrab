import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

interface PlaceholderPageProps {
  title: string
  subtitle?: string
  showBackLink?: boolean
}

export async function PlaceholderPage({
  title,
  subtitle,
  showBackLink = false,
}: PlaceholderPageProps) {
  const t = await getTranslations('common.states')

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col gap-6 py-8">
      <Card>
        <CardHeader className="text-start">
          <div className="mb-2">
            <Badge variant="accent">{t('comingSoon')}</Badge>
          </div>
          <CardTitle className="text-2xl">{title}</CardTitle>
          <CardDescription>{subtitle ?? t('comingSoonDesc')}</CardDescription>
        </CardHeader>
        {showBackLink && (
          <CardContent>
            <Button asChild variant="outline" size="sm">
              <Link href="/">{t('backToDiscover')}</Link>
            </Button>
          </CardContent>
        )}
      </Card>
    </section>
  )
}
