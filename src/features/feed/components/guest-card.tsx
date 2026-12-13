import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { UsersThreeIcon } from '@phosphor-icons/react/dist/ssr'
import { cn } from '@/lib/utils'

/** Sign-in prompt for guests: in place of Following, and compact above For you. */
export function GuestCard({ next, compact = false }: { next: string; compact?: boolean }) {
  const t = useTranslations('feed.guest')
  const login = `/login?next=${encodeURIComponent(next)}`
  const signup = `/signup?next=${encodeURIComponent(next)}`

  if (compact) {
    return (
      <div className="mx-4 mt-4 flex items-start gap-3 rounded-xl bg-muted p-3.5">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-ink text-white">
          <UsersThreeIcon className="size-5" />
        </span>
        <div className="min-w-0 flex-1 text-small leading-snug">
          <p className="font-semibold">{t('title')}</p>
          <p className="text-ink-2">{t('body')}</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <Link
              href={login}
              className="inline-flex h-[34px] items-center rounded-[8px] bg-ink px-3.5 text-small font-semibold text-white hover:bg-ink/90"
            >
              {t('signIn')}
            </Link>
            <Link
              href={signup}
              className="inline-flex h-[34px] items-center rounded-[8px] bg-background px-3.5 text-small font-semibold text-ink hover:bg-[#f7f7f7]"
            >
              {t('signUp')}
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={cn('flex flex-col items-center px-8 py-12 text-center')}>
      <span className="mb-3 grid size-16 place-items-center rounded-full border border-ink">
        <UsersThreeIcon className="size-8" />
      </span>
      <h2 className="text-heading font-semibold">{t('title')}</h2>
      <p className="mt-1 max-w-sm text-small text-ink-2">{t('body')}</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Link
          href={login}
          className="inline-flex h-[34px] items-center rounded-[8px] bg-ink px-4 text-small font-semibold text-white hover:bg-ink/90"
        >
          {t('signIn')}
        </Link>
        <Link
          href={signup}
          className="inline-flex h-[34px] items-center rounded-[8px] bg-fill px-4 text-small font-semibold text-ink hover:bg-[#e3e3e3]"
        >
          {t('signUp')}
        </Link>
      </div>
    </div>
  )
}
