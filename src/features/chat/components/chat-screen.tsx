'use client'

import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { CaretLeftIcon } from '@phosphor-icons/react'
import { headerIconButton } from '@/components/shell/page-header'
import { CircleAvatar } from '@/features/circles/components/circle-ui'

/**
 * iOS Safari doesn't shrink the layout viewport for the keyboard, so a full-height chat
 * would hide its composer behind it. Follow the visual viewport while it's smaller than the
 * window (keyboard open); otherwise plain CSS (100dvh) does the job.
 */
function useKeyboardViewport(): { height: number; top: number } | null {
  const [box, setBox] = useState<{ height: number; top: number } | null>(null)
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const update = () => {
      const keyboard = window.innerHeight - vv.height > 80
      setBox(keyboard ? { height: vv.height, top: vv.offsetTop } : null)
    }
    update()
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
    }
  }, [])
  return box
}

export interface ChatScreenProps {
  back: string
  title: string
  subtitle?: string
  avatarName: string
  /** Tapping the title opens this (the circle / student page). */
  infoHref: string
  infoLabel: string
  children: ReactNode
}

/**
 * Full-screen chat: its own header and scroll area, composer pinned to the bottom, the tab
 * bar covered (like every messaging app). On desktop it sits beside the sidebar.
 */
export function ChatScreen({ back, title, subtitle, avatarName, infoHref, infoLabel, children }: ChatScreenProps) {
  const t = useTranslations('chat.screen')
  const keyboard = useKeyboardViewport()

  // The page behind must not scroll (iOS rubber-banding under a fixed screen).
  useEffect(() => {
    const html = document.documentElement
    const prev = html.style.overflow
    html.style.overflow = 'hidden'
    return () => {
      html.style.overflow = prev
    }
  }, [])

  return (
    <div
      className="fixed inset-x-0 top-0 z-50 flex h-dvh flex-col bg-background md:start-[72px] lg:start-[244px]"
      style={keyboard ? { height: keyboard.height, transform: `translateY(${keyboard.top}px)` } : undefined}
    >
      <header className="shrink-0 border-b border-line bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center gap-1 px-1.5">
          <Link href={back} aria-label={t('back')} className={headerIconButton}>
            <CaretLeftIcon className="rtl:-scale-x-100" />
          </Link>
          <Link
            href={infoHref}
            aria-label={`${title} · ${infoLabel}`}
            className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-1.5 py-1 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
          >
            <CircleAvatar name={avatarName} size={42} />
            <span className="min-w-0 flex-1 text-start">
              <span className="block truncate text-name font-semibold leading-tight text-ink">
                <bdi>{title}</bdi>
              </span>
              {subtitle && <span className="block truncate text-meta text-ink-2">{subtitle}</span>}
            </span>
          </Link>
        </div>
      </header>
      <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col">{children}</div>
    </div>
  )
}
