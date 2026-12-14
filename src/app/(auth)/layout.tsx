import { GlobeSimpleIcon } from '@phosphor-icons/react/dist/ssr'
import { cookies } from 'next/headers'
import { LocaleSwitcher } from '@/components/shell/locale-switcher'
import { ThemeIconButton } from '@/components/shell/theme-toggle'
import { THEME_COOKIE, parseTheme } from '@/lib/theme'

/**
 * Sign-in / sign-up: a clean centred column (Instagram-style), full-bleed on the white
 * canvas. The language switch sits at the top so guests on phones can change it too.
 */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value)
  return (
    <div data-bleed="" className="flex min-h-[calc(100dvh-var(--tabbar-h)-24px)] flex-col md:min-h-dvh">
      <div className="flex items-center justify-end gap-0.5 px-2 pt-2 text-ink">
        <GlobeSimpleIcon aria-hidden="true" className="size-5" />
        <LocaleSwitcher />
        <ThemeIconButton initial={theme} />
      </div>
      <div className="mx-auto flex w-full max-w-[382px] flex-1 flex-col justify-center px-4 pb-10 pt-2 sm:max-w-[400px] sm:pb-16">
        {children}
      </div>
    </div>
  )
}
