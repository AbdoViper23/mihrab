'use client'

import { useSyncExternalStore } from 'react'
import { useTranslations } from 'next-intl'
import { MoonIcon, SunIcon } from '@phosphor-icons/react'
import { Switch } from '@/components/ui/switch'
import { THEME_COOKIE, type Theme } from '@/lib/theme'

const listeners = new Set<() => void>()

function readTheme(): Theme {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
}

/** Applies the theme now (class on <html>) and remembers it for the server (cookie, 1 year). */
function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark')
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; samesite=lax`
  const meta = document.querySelector('meta[name="theme-color"]')
  meta?.setAttribute('content', theme === 'dark' ? '#0B1220' : '#FFFFFF')
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Current theme, kept in sync when the user flips it. */
export function useTheme(initial: Theme = 'light'): Theme {
  return useSyncExternalStore(subscribe, readTheme, () => initial)
}

/** Settings row switch (on = dark). */
export function ThemeSwitch({ initial, id = 'theme-switch' }: { initial: Theme; id?: string }) {
  const t = useTranslations('common.theme')
  const theme = useTheme(initial)
  return (
    <Switch
      id={id}
      aria-label={t('dark')}
      checked={theme === 'dark'}
      onCheckedChange={(on) => applyTheme(on ? 'dark' : 'light')}
    />
  )
}

/** Sidebar row: moon in light mode, sun in dark mode. */
export function SidebarThemeSwitch({ initial }: { initial: Theme }) {
  const t = useTranslations('common.theme')
  const theme = useTheme(initial)
  const next: Theme = theme === 'dark' ? 'light' : 'dark'
  const Icon = theme === 'dark' ? SunIcon : MoonIcon
  return (
    <button
      type="button"
      title={t(next)}
      aria-label={t(next)}
      onClick={() => applyTheme(next)}
      className="flex h-12 w-full items-center gap-4 rounded-[8px] px-2.5 text-heading text-ink transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
    >
      <Icon className="size-[26px] shrink-0" />
      <span className="sr-only lg:not-sr-only lg:truncate">{t(next)}</span>
    </button>
  )
}

/** Compact 40px icon button (sign-in screens, where guests on phones have no Me page). */
export function ThemeIconButton({ initial }: { initial: Theme }) {
  const t = useTranslations('common.theme')
  const theme = useTheme(initial)
  const next: Theme = theme === 'dark' ? 'light' : 'dark'
  const Icon = theme === 'dark' ? SunIcon : MoonIcon
  return (
    <button
      type="button"
      title={t(next)}
      aria-label={t(next)}
      onClick={() => applyTheme(next)}
      className="grid size-10 place-items-center rounded-full text-ink transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
    >
      <Icon className="size-5" />
    </button>
  )
}
