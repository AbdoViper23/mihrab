'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Bell, BookOpen, Compass, LogOut, MapPin, Settings, User } from 'lucide-react'
import { cn } from '@/lib/utils'
import { logoutAction } from '@/features/auth/actions'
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

export function AppNav({ user }: AppNavProps) {
  const pathname = usePathname()
  const t = useTranslations('common')

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur-xs">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
          {/* Brand + desktop nav */}
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="flex items-center gap-2 text-lg font-bold tracking-tight text-primary"
            >
              <span
                aria-hidden="true"
                className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs"
              >
                <svg viewBox="0 0 24 24" className="size-4 fill-none stroke-current" strokeWidth="2">
                  <path d="M5 20V11a7 7 0 0 1 14 0v9" />
                  <path d="M9 20v-5a3 3 0 0 1 6 0v5" />
                  <path d="M3 20h18" />
                </svg>
              </span>
              <span>{t('appName')}</span>
            </Link>

            <nav aria-label={t('appName')} className="hidden items-center gap-1 md:flex">
              {NAV_ITEMS.map(({ href, key, icon: Icon }) => {
                const active = isActivePath(pathname, href)
                return (
                  <Link
                    key={href}
                    href={href}
                    className={cn(
                      'inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                      active
                        ? 'bg-primary/10 text-primary'
                        : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                    )}
                  >
                    <Icon className="size-4" />
                    <span>{t(`nav.${key}`)}</span>
                  </Link>
                )
              })}
            </nav>
          </div>

          {/* Actions: locale switch, notifications bell, auth/avatar */}
          <div className="flex items-center gap-1.5">
            <LocaleSwitcher />

            <Button
              variant="ghost"
              size="icon"
              asChild
              aria-label={t('nav.notifications')}
              className={cn(
                'relative text-muted-foreground hover:text-foreground',
                isActivePath(pathname, '/notifications') && 'bg-primary/10 text-primary',
              )}
            >
              <Link href="/notifications">
                <Bell className="size-4" />
              </Link>
            </Button>

            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t('nav.accountMenu')}
                    className="rounded-full"
                  >
                    <Avatar className="size-8">
                      <AvatarFallback>{initialsFrom(user.displayName)}</AvatarFallback>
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
              <Button asChild size="sm">
                <Link href="/login">{t('nav.signIn')}</Link>
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label={t('appName')}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur-xs md:hidden"
      >
        <div className="grid h-16 grid-cols-4">
          {NAV_ITEMS.map(({ href, key, icon: Icon }) => {
            const active = isActivePath(pathname, href)
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  'flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors',
                  active ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
                )}
              >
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
