import { getTranslations } from 'next-intl/server'

/** Desktop-only, one quiet line under the content (mobile has the tab bar instead). */
export async function SiteFooter() {
  const t = await getTranslations('common')
  return (
    <footer className="hidden px-6 pb-6 pt-2 text-center text-meta text-ink-2 md:block">
      <span>
        {t('appName')} · {t('tagline')}
      </span>
      <span aria-hidden="true"> · </span>
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noopener noreferrer"
        className="hover:text-ink hover:underline"
      >
        {t('footer.osm')}
      </a>
    </footer>
  )
}
