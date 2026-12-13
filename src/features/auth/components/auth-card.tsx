import type { ReactNode } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { BrandSymbol } from '@/components/shell/brand-mark'
import { cn } from '@/lib/utils'

/** Hairline box on sm+, borderless on phones (the page is already the card). */
export const authBox = 'sm:rounded-[12px] sm:border sm:border-line'

/** Logo symbol, wordmark, title and subtitle above an auth form. */
export function AuthCard({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle: string
  children: ReactNode
}) {
  const t = useTranslations('common')
  return (
    <div className={cn(authBox, 'flex flex-col sm:px-8 sm:py-9')}>
      <div className="flex flex-col items-center text-center">
        <BrandSymbol variant="full" title={t('appName')} className="size-16" />
        <h1 className="mt-4 text-title font-semibold tracking-[-0.01em] [html[lang=ar]_&]:tracking-normal">
          {title}
        </h1>
        <p className="mt-1 text-small text-ink-2">{subtitle}</p>
      </div>
      <div className="mt-6">{children}</div>
    </div>
  )
}

/** "New to Mihrab? Create an account" box under the card. */
export function AuthSwitch({ prompt, href, label }: { prompt: string; href: string; label: string }) {
  return (
    <p className={cn(authBox, 'mt-3 py-5 text-center text-small text-ink-2 sm:mt-2.5')}>
      <span>{prompt}</span>{' '}
      <Link href={href} className="font-semibold text-ink hover:underline">
        {label}
      </Link>
    </p>
  )
}

/** Label + input + error, with the error tied to the input for screen readers. */
export function AuthField({
  id,
  label,
  error,
  children,
}: {
  id: string
  label: string
  error?: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-small font-medium text-ink">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-meta text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
