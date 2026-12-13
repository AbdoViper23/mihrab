'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { toggleFollowMosqueAction } from '@/features/mosques/actions'
import { cn } from '@/lib/utils'

export interface FollowButtonProps {
  mosqueId: string
  mosqueSlug: string
  mosqueName: string
  initialFollowing: boolean
  isAuthenticated: boolean
  /** text = "Follow" link in a post header; button = 34px navy/grey button (rows, cards). */
  variant?: 'text' | 'button'
  className?: string
}

/**
 * Follow / Following toggle (optimistic). Guests go to /login?next=<this page>.
 * Uses the existing toggleFollowMosqueAction, then refreshes the page's server data.
 */
export function FollowButton({
  mosqueId,
  mosqueSlug,
  mosqueName,
  initialFollowing,
  isAuthenticated,
  variant = 'button',
  className,
}: FollowButtonProps) {
  const t = useTranslations('feed.follow')
  const router = useRouter()
  const [following, setFollowing] = useState(initialFollowing)
  const [isPending, startTransition] = useTransition()

  function goToLogin() {
    const here = `${window.location.pathname}${window.location.search}`
    router.push(`/login?next=${encodeURIComponent(here)}`)
  }

  function onClick() {
    if (!isAuthenticated) {
      goToLogin()
      return
    }
    const next = !following
    setFollowing(next)
    startTransition(async () => {
      const res = await toggleFollowMosqueAction(mosqueId, next, mosqueSlug)
      if (!res.ok) {
        setFollowing(!next)
        if (res.code === 'UNAUTHENTICATED') {
          goToLogin()
          return
        }
        toast.error(t('failed'))
        return
      }
      toast(next ? t('followedToast', { name: mosqueName }) : t('unfollowedToast', { name: mosqueName }))
      router.refresh()
    })
  }

  if (variant === 'text') {
    if (following) return null
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={isPending}
        className={cn(
          'relative shrink-0 font-semibold text-ink before:absolute before:-inset-x-1 before:-inset-y-3 before:content-[""] hover:opacity-70 disabled:opacity-50',
          className,
        )}
      >
        {t('follow')}
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isPending}
      aria-pressed={following}
      className={cn(
        'relative inline-flex h-[34px] shrink-0 items-center justify-center whitespace-nowrap rounded-[8px] px-4 text-small font-semibold transition-colors before:absolute before:inset-x-0 before:-inset-y-[5px] before:content-[""] active:opacity-70 disabled:opacity-60',
        following ? 'bg-fill text-ink hover:bg-[#e3e3e3]' : 'bg-ink text-white hover:bg-ink/90',
        className,
      )}
    >
      {following ? t('following') : t('follow')}
    </button>
  )
}
