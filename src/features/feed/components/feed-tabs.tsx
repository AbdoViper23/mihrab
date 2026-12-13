import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'

export type FeedTab = 'following' | 'foryou'

/** Following / For you switch (concept-final `.seg`); sticky under the mobile top bar. */
export function FeedTabs({ active }: { active: FeedTab }) {
  const t = useTranslations('feed.tabs')
  const tabs: Array<{ key: FeedTab; label: string }> = [
    { key: 'following', label: t('following') },
    { key: 'foryou', label: t('forYou') },
  ]
  return (
    <nav
      aria-label={t('label')}
      className="sticky top-14 z-20 flex border-b border-line bg-background md:top-0"
    >
      {tabs.map(({ key, label }) => {
        const selected = key === active
        return (
          <Link
            key={key}
            href={`/?feed=${key}`}
            replace
            scroll={false}
            aria-current={selected ? 'page' : undefined}
            className={cn(
              'relative grid h-11 flex-1 place-items-center text-name transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
              selected ? 'font-semibold text-ink' : 'font-medium text-ink-2 hover:text-ink',
            )}
          >
            {label}
            <span
              aria-hidden="true"
              className={cn(
                'absolute inset-x-0 -bottom-px h-px bg-ink transition-transform duration-200',
                selected ? 'scale-x-100' : 'scale-x-0',
              )}
            />
          </Link>
        )
      })}
    </nav>
  )
}
