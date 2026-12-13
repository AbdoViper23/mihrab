import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { BrandSymbol } from './brand-mark'

export async function SiteFooter() {
  const t = await getTranslations('common')
  return (
    <footer className="mb-16 border-t border-border md:mb-0">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <Link href="/" className="flex items-center gap-2 font-semibold text-foreground">
          <BrandSymbol className="size-6" />
          <span>{t('appName')}</span>
          <span className="font-normal text-muted-foreground">{t('tagline')}</span>
        </Link>
        <p className="text-xs">
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-foreground hover:underline"
          >
            {t('footer.osm')}
          </a>
        </p>
      </div>
    </footer>
  )
}
