import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { Compass, MapPin } from 'lucide-react'
import { BrandSymbol } from '@/components/shell/brand-mark'
import { Button } from '@/components/ui/button'

export default async function NotFound() {
  const t = await getTranslations('common.notFound')
  return (
    <section className="mx-auto flex max-w-lg flex-col items-center gap-5 py-16 text-center">
      <BrandSymbol variant="full" className="size-24 opacity-90" />
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t('title')}</h1>
        <p className="text-muted-foreground">{t('description')}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild>
          <Link href="/">
            <Compass className="size-4" />
            <span>{t('home')}</span>
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/map">
            <MapPin className="size-4" />
            <span>{t('map')}</span>
          </Link>
        </Button>
      </div>
    </section>
  )
}
