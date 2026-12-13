'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { BookOpen, Compass, LogOut, MapPin, Settings, User } from 'lucide-react'
import { cn } from '@/lib/utils'
import { logoutAction } from '@/features/auth/actions'
import { NotificationBell } from '@/features/notifications/components/notification-bell'
import { BrandSymbol } from './brand-mark'
import { LocaleSwitcher } from './locale-switcher'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export interface ShellUser {
  id: string
  email: string
  displayName: string
}

interface AppNavProps {
  user: ShellUser | null
  initialUnreadCount?: number
}

const NAV_ITEMS = [
  { href: '/', key: 'discover' as const, icon: Compass },
  { href: '/map', key: 'map' as const, icon: MapPin },
  { href: '/library', key: 'library' as const, icon: BookOpen },
  { href: '/me', key: 'myStuff' as const, icon: User },
]

function isActivePath(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/'
  return pathname === href || pathname.startsWith(`${href}/`)
}

function initialsFrom(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'M'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

export function AppNav({ user, initialUnreadCount = 0 }: AppNavProps) {
  const pathname = usePathname()
  const t = useTranslations('common')

  return (
    <>
      <header className="on-navy sticky top-0 z-40 border-b border-white/10 bg-brand-navy">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
          {/* Brand + desktop nav */}
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="flex items-center gap-2.5 rounded-lg text-xl font-semibold tracking-tight text-brand-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <BrandSymbol tone="ivory" className="size-8" />
              <span>{t('appName')}</span>
            </Link>

            <nav aria-label={t('appName')} className="hidden items-center gap-1 md:flex">
              {NAV_ITEMS.map(({ href, key, icon: Icon }) => {
                const active = isActivePath(pathname, href)
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'relative inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                      active
                        ? 'text-brand-ivory'
                        : 'text-brand-ivory/65 hover:bg-white/5 hover:text-brand-ivory',
                    )}
                  >
                    <Icon className="size-4" />
                    <span>{t(`nav.${key}`)}</span>
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute -bottom-[9px] start-1/2 size-1.5 -translate-x-1/2 rounded-full bg-brand-gold rtl:translate-x-1/2"
                      />
                    )}
                  </Link>
                )
              })}
            </nav>
          </div>

          {/* Actions: locale switch, notifications bell, auth/avatar */}
          <div className="flex items-center gap-1.5">
            <LocaleSwitcher />

            <NotificationBell
              userId={user?.id ?? null}
              initialUnreadCount={initialUnreadCount}
            />

            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t('nav.accountMenu')}
                    className="rounded-full"
                  >
                    <Avatar className="size-8 ring-1 ring-white/20">
                      <AvatarFallback className="bg-brand-gold text-xs font-semibold text-brand-navy">{initialsFrom(user.displayName)}</AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuLabel className="flex flex-col gap-0.5 text-start">
                    <span className="truncate text-sm font-medium text-foreground">
                      {user.displayName}
                    </span>
                    <span className="truncate text-xs font-normal text-muted-foreground">
                      {user.email}
                    </span>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/me">
                      <User className="size-4" />
                      <span>{t('nav.myStuff')}</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/manage">
                      <Settings className="size-4" />
                      <span>{t('nav.manageMosques')}</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={() => {
                      void logoutAction()
                    }}
                    className="text-destructive focus:text-destructive"
                  >
                    <LogOut className="size-4" />
                    <span>{t('nav.signOut')}</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button asChild size="sm" variant="gold">
                <Link href="/login">{t('nav.signIn')}</Link>
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label={t('appName')}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm md:hidden"
      >
        <div className="grid h-16 grid-cols-4">
          {NAV_ITEMS.map(({ href, key, icon: Icon }) => {
            const active = isActivePath(pathname, href)
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors',
                  active ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 size-1.5 rounded-full bg-brand-gold"
                  />
                )}
                <Icon className={cn('size-5', active && 'stroke-[2.25]')} />
                <span className="truncate max-w-full px-1">{t(`nav.${key}`)}</span>
              </Link>
            )
          })}
        </div>
      </nav>
    </>
  )
}
