'use client'

import { useEffect, useState, useTransition, type ReactNode } from 'react'
import Link, { useLinkStatus } from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import {
  BellIcon,
  BooksIcon,
  GearSixIcon,
  GlobeSimpleIcon,
  HouseIcon,
  MagnifyingGlassIcon,
  MapTrifoldIcon,
  SignInIcon,
  SignOutIcon,
  UserCircleIcon,
  ChatsCircleIcon,
} from '@phosphor-icons/react/dist/ssr'
import type { Icon } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'
import { logoutAction } from '@/features/auth/actions'
import {
  NOTIFICATION_RECEIVED_EVENT,
  UnreadBadge,
  useUnreadNotifications,
} from '@/features/notifications/components/notification-bell'
import { getChatUnreadClient } from '@/features/chat/client-reads'
import { setLocaleAction } from '@/i18n/actions'
import type { Theme } from '@/lib/theme'
import { SidebarThemeSwitch } from './theme-toggle'
import type { Locale } from '@/i18n/config'
import { BrandSymbol } from './brand-mark'

export interface ShellUser {
  id: string
  email: string
  displayName: string
}

/**
 * Unread messages for the Circles tab: from the server on first load, then refreshed on every
 * navigation (the layout doesn't re-render) and when a new private message arrives.
 */
function useChatUnread(userId: string | null, initial: number, pathname: string): number {
  const [count, setCount] = useState(initial)
  useEffect(() => {
    if (!userId) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      void getChatUnreadClient(userId).then((n) => {
        if (!cancelled) setCount(n)
      })
    }, 400)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [userId, pathname])
  useEffect(() => {
    if (!userId) return
    const onNotification = (e: Event) => {
      const row = (e as CustomEvent<{ type?: string; link?: string | null }>).detail
      if (row?.type === 'message.new' && row.link !== window.location.pathname) setCount((n) => n + 1)
    }
    window.addEventListener(NOTIFICATION_RECEIVED_EVENT, onNotification)
    return () => window.removeEventListener(NOTIFICATION_RECEIVED_EVENT, onNotification)
  }, [userId])
  return userId ? count : 0
}

interface AppNavProps {
  user: ShellUser | null
  initialUnreadCount?: number
  /** Unread chat messages (Circles tab badge). */
  initialChatUnread?: number
  theme?: Theme
}

type NavKey = 'home' | 'explore' | 'map' | 'library' | 'circles' | 'activity' | 'me' | 'manage'

function isActivePath(pathname: string, href: string): boolean {
  const path = href.split('?')[0]
  if (path === '/') return pathname === '/'
  return pathname === path || pathname.startsWith(`${path}/`)
}

function initialsFrom(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'M'
  if (parts.length === 1) return Array.from(parts[0]).slice(0, 2).join('').toUpperCase()
  return `${Array.from(parts[0])[0]}${Array.from(parts[1])[0]}`.toUpperCase()
}

/** The signed-in user's monogram; navy ring when the Me tab is active (concept `.tab .av`). */
function MeAvatar({ user, active, size }: { user: ShellUser; active: boolean; size: number }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid shrink-0 select-none place-items-center rounded-full bg-tint font-semibold leading-none text-ink transition-shadow',
        active && 'shadow-[0_0_0_1.5px_var(--background),0_0_0_3px_var(--ink)]',
      )}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
    >
      {initialsFrom(user.displayName)}
    </span>
  )
}

/**
 * App navigation.
 * - Mobile: fixed bottom tab bar, icon + short label (Home, Explore, Circles, Activity, Me),
 *   --tabbar-h + safe area. Labels matter here: many mosque users are not icon-literate.
 * - Desktop (md+): fixed start sidebar, 72px icon rail on md, 244px with labels on lg+.
 * One realtime subscription feeds the Activity badge in both.
 */
export function AppNav({ user, initialUnreadCount = 0, initialChatUnread = 0, theme = 'light' }: AppNavProps) {
  const pathname = usePathname()
  const t = useTranslations('common')
  const unread = useUnreadNotifications(user?.id ?? null, initialUnreadCount)
  const chatUnread = useChatUnread(user?.id ?? null, initialChatUnread, pathname)
  const meHref = user ? '/me' : '/login?next=%2Fme'

  const sidebarItems: Array<{ key: NavKey; href: string; icon: Icon }> = [
    { key: 'home', href: '/', icon: HouseIcon },
    { key: 'explore', href: '/explore', icon: MagnifyingGlassIcon },
    { key: 'map', href: '/map', icon: MapTrifoldIcon },
    { key: 'library', href: '/library', icon: BooksIcon },
    { key: 'circles', href: '/circles', icon: ChatsCircleIcon },
    { key: 'activity', href: '/notifications', icon: BellIcon },
    { key: 'me', href: meHref, icon: UserCircleIcon },
    ...(user ? [{ key: 'manage' as const, href: '/manage', icon: GearSixIcon }] : []),
  ]

  const tabItems = sidebarItems.filter((item) =>
    (['home', 'explore', 'circles', 'activity', 'me'] as NavKey[]).includes(item.key),
  )

  function renderIcon(key: NavKey, IconComponent: Icon, active: boolean, size: number): ReactNode {
    if (key === 'me' && user) return <MeAvatar user={user} active={active} size={size} />
    return (
      <span className="relative grid place-items-center">
        <IconComponent
          weight={active ? 'fill' : 'regular'}
          style={{ width: size, height: size }}
        />
        {key === 'activity' && <UnreadBadge count={unread} />}
        {key === 'circles' && <UnreadBadge count={chatUnread} />}
      </span>
    )
  }

  return (
    <>
      <a
        href="#main"
        className="sr-only z-50 rounded-[8px] bg-ink px-3 py-2 text-small font-semibold text-on-ink focus:not-sr-only focus:fixed focus:start-3 focus:top-3"
      >
        {t('nav.skipToContent')}
      </a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 start-0 z-40 hidden w-[72px] flex-col border-e border-line bg-background px-3 pb-5 pt-6 md:flex lg:w-[244px]">
        <Link
          href="/"
          aria-label={t('appName')}
          className="mb-6 flex h-12 items-center gap-2 rounded-[8px] px-2.5 text-ink focus-visible:outline-2 focus-visible:outline-ring"
        >
          <BrandSymbol className="size-7" />
          <span className="hidden text-[21px] font-semibold tracking-[-0.02em] lg:inline [html[lang=ar]_&]:text-[22px] [html[lang=ar]_&]:tracking-normal">
            {t('appName')}
          </span>
        </Link>

        <nav aria-label={t('nav.mainNav')} className="flex flex-col gap-1">
          {sidebarItems.map(({ key, href, icon }) => {
            const active = isActivePath(pathname, href)
            return (
              <Link
                key={key}
                href={href}
                title={t(`nav.${key}`)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex h-12 items-center gap-4 rounded-[8px] px-2.5 text-heading text-ink transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring',
                  active ? 'font-semibold' : 'font-normal',
                )}
              >
                <NavPending edge="start" />
                {renderIcon(key, icon, active, 26)}
                <span className="sr-only lg:not-sr-only lg:truncate">{t(`nav.${key}`)}</span>
              </Link>
            )
          })}
        </nav>

        <div className="mt-auto flex flex-col gap-1">
          <SidebarLocaleSwitch />
          <SidebarThemeSwitch initial={theme} />
          {user ? (
            <form action={logoutAction}>
              <button
                type="submit"
                title={t('nav.signOut')}
                className="flex h-12 w-full items-center gap-4 rounded-[8px] px-2.5 text-heading text-ink transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
              >
                <SignOutIcon className="size-[26px] shrink-0 rtl:-scale-x-100" />
                <span className="sr-only lg:not-sr-only lg:truncate">{t('nav.signOut')}</span>
              </button>
            </form>
          ) : (
            <Link
              href="/login"
              title={t('nav.signIn')}
              className="flex h-12 items-center gap-4 rounded-[8px] px-2.5 text-heading font-semibold text-ink transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
            >
              <SignInIcon className="size-[26px] shrink-0 rtl:-scale-x-100" />
              <span className="sr-only lg:not-sr-only lg:truncate">{t('nav.signIn')}</span>
            </Link>
          )}
        </div>
      </aside>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label={t('nav.mainNav')}
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        {tabItems.map(({ key, href, icon }) => {
          const active = isActivePath(pathname, href)
          return (
            <Link
              key={key}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative flex h-[var(--tabbar-h)] min-w-0 flex-col items-center justify-center gap-0.5 text-ink focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring',
                active ? 'text-ink' : 'text-ink-2',
              )}
            >
              <NavPending edge="top" />
              {renderIcon(key, icon, active, 24)}
              <span
                className={cn(
                  'max-w-full truncate px-0.5 text-[11px] leading-tight',
                  active ? 'font-semibold' : 'font-normal',
                )}
              >
                {t(`nav.${key}`)}
              </span>
            </Link>
          )
        })}
      </nav>
    </>
  )
}

/** Language toggle row for the sidebar (the target language's own name, e.g. "العربية"). */
function SidebarLocaleSwitch() {
  const locale = useLocale() as Locale
  const t = useTranslations('common.nav')
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const next: Locale = locale === 'en' ? 'ar' : 'en'

  return (
    <button
      type="button"
      disabled={isPending}
      title={t('switchLanguage')}
      onClick={() =>
        startTransition(async () => {
          await setLocaleAction(next)
          router.refresh()
        })
      }
      className="flex h-12 w-full items-center gap-4 rounded-[8px] px-2.5 text-heading text-ink transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60"
    >
      <GlobeSimpleIcon className="size-[26px] shrink-0" />
      <span lang={next} className="sr-only lg:not-sr-only lg:truncate">
        {t('language')}
      </span>
    </button>
  )
}

/**
 * Thin gold bar on the nav link that was just tapped, while its page loads. On a slow
 * connection the prefetch often hasn't finished when the user taps, and without this the tap
 * looks like it did nothing. Shown only after 120 ms so fast navigations don't flash it.
 * Must render inside the <Link> (useLinkStatus reads the nearest Link).
 */
function NavPending({ edge }: { edge: 'top' | 'start' }) {
  const { pending } = useLinkStatus()
  return (
    <span
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute rounded-full bg-gold opacity-0 transition-opacity duration-150',
        edge === 'top' ? 'inset-x-[30%] top-0 h-[3px]' : 'inset-y-3 start-0 w-[3px]',
        pending && 'animate-pulse opacity-100 delay-[120ms]',
      )}
    />
  )
}
