import type { ReactNode } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { CaretLeftIcon } from '@phosphor-icons/react/dist/ssr'
import { cn } from '@/lib/utils'
import { BackButton } from './back-button'

/**
 * Classes for a 44px round icon button in a PageHeader's `start`/`end` slots
 * (Link or button with a 24–26px Phosphor icon inside).
 */
export const headerIconButton =
  'relative grid size-11 shrink-0 place-items-center rounded-full transition-colors hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-current [&_svg]:size-[26px]'

export interface PageHeaderProps {
  title?: ReactNode
  /** A URL to link back to, or `true` to go back in history (falls back to `/`). */
  back?: string | true
  /** Replaces the back button / sits before the title (e.g. the logo on Home). */
  start?: ReactNode
  /** Actions at the end (icon buttons). */
  end?: ReactNode
  /** dark = mosque profile hero bar (#0B1220, ivory text, centred title). */
  variant?: 'default' | 'dark'
  /** Hairline under the bar. Default true. */
  ruled?: boolean
  /** Hide the whole bar from md up, where the sidebar already shows the logo. */
  hideOnDesktop?: boolean
  className?: string
}

/**
 * Sticky 56px top bar for a page (concept-final `.topbar` / `.hbar`). Using it also makes
 * the page full-bleed: it carries [data-bleed], which removes <main>'s default padding,
 * so the page lays out its own edge-to-edge content.
 */
export function PageHeader({
  title,
  back,
  start,
  end,
  variant = 'default',
  ruled = true,
  hideOnDesktop = false,
  className,
}: PageHeaderProps) {
  const t = useTranslations('common.social')
  const dark = variant === 'dark'
  const iconButton = cn(headerIconButton, dark && 'hover:bg-white/10')

  const backNode =
    back === true ? (
      <BackButton label={t('back')} className={iconButton} />
    ) : typeof back === 'string' ? (
      <Link href={back} aria-label={t('back')} className={iconButton}>
        <CaretLeftIcon className="size-6 rtl:-scale-x-100" />
      </Link>
    ) : null

  return (
    <header
      data-bleed=""
      data-page-header=""
      className={cn(
        'sticky top-0 z-30 h-14 shrink-0',
        dark
          ? 'grid grid-cols-[44px_minmax(0,1fr)_44px] items-center bg-hero px-1.5 text-ivory'
          : 'flex items-center gap-1 bg-background pe-2 text-ink',
        !dark && (backNode ? 'ps-1.5' : 'ps-4'),
        ruled && !dark && 'shadow-[0_1px_0_var(--line)]',
        hideOnDesktop && 'md:hidden',
        className,
      )}
    >
      {dark ? (
        <>
          <div className="flex items-center">{backNode ?? start}</div>
          <h1 className="truncate text-center text-heading font-semibold">{title}</h1>
          <div className="flex items-center justify-end">{end}</div>
        </>
      ) : (
        <>
          {backNode}
          {start}
          {title != null && (
            <h1
              className={cn(
                'min-w-0 truncate font-semibold',
                backNode ? 'text-heading' : 'text-title',
              )}
            >
              {title}
            </h1>
          )}
          <div className="ms-auto flex shrink-0 items-center">{end}</div>
        </>
      )}
    </header>
  )
}
