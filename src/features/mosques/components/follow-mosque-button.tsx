'use client'

import { useState, useTransition } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { BellRingingIcon, BellSimpleIcon, CheckIcon } from '@phosphor-icons/react'
import { toast } from 'sonner'
import { toggleFollowMosqueAction } from '@/features/mosques/actions'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface FollowMosqueButtonProps {
  mosqueId: string
  mosqueSlug?: string
  initialFollowing?: boolean
  isAuthenticated?: boolean
  size?: 'sm' | 'default'
  /**
   * default = labelled navy/grey button ("Follow mosque");
   * hero = the gold pill on the dark mosque-profile hero ("Follow");
   * compact = short "Follow" label, navy / grey (post headers, lesson page).
   */
  variant?: 'default' | 'hero' | 'compact'
  className?: string
}

export function FollowMosqueButton({
  mosqueId,
  mosqueSlug,
  initialFollowing = false,
  isAuthenticated = false,
  size = 'default',
  variant = 'default',
  className,
}: FollowMosqueButtonProps) {
  const router = useRouter()
  const pathname = usePathname()
  const t = useTranslations('mosques')
  const [following, setFollowing] = useState(initialFollowing)
  const [isPending, startTransition] = useTransition()

  function handleClick() {
    if (!isAuthenticated) {
      const nextPath = pathname || '/'
      router.push(`/login?next=${encodeURIComponent(nextPath)}`)
      return
    }

    const nextFollowing = !following
    setFollowing(nextFollowing)

    startTransition(async () => {
      const res = await toggleFollowMosqueAction(mosqueId, nextFollowing, mosqueSlug)
      if (!res.ok) {
        setFollowing(!nextFollowing)
        if (res.code === 'UNAUTHENTICATED') {
          const nextPath = pathname || '/'
          router.push(`/login?next=${encodeURIComponent(nextPath)}`)
          return
        }
        toast.error(res.error)
        return
      }

      toast.success(nextFollowing ? t('followedToast') : t('unfollowedToast'))
      router.refresh()
    })
  }

  if (variant === 'hero') {
    return (
      <button
        type="button"
        disabled={isPending}
        data-mosque-id={mosqueId}
        aria-pressed={following}
        onClick={handleClick}
        className={cn(
          'inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full px-5 text-body font-semibold transition-colors active:opacity-70 disabled:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
          following
            ? 'bg-hero-3 text-ivory shadow-[inset_0_0_0_1px_rgb(247_243_234/0.14)] hover:bg-[#22345a]'
            : 'bg-gold text-brand-navy hover:bg-[#e0ad24]',
          className,
        )}
      >
        {following && <CheckIcon weight="bold" className="size-[18px] text-gold" />}
        <span className="truncate">{following ? t('profile.following') : t('profile.follow')}</span>
      </button>
    )
  }

  const label =
    variant === 'compact'
      ? following
        ? t('profile.following')
        : t('profile.follow')
      : following
        ? t('following')
        : t('follow')

  return (
    <Button
      type="button"
      variant={following ? 'secondary' : 'default'}
      size={size}
      disabled={isPending}
      data-mosque-id={mosqueId}
      aria-pressed={following}
      onClick={handleClick}
      className={className}
    >
      {following ? (
        <BellRingingIcon weight="fill" className="size-[18px]" />
      ) : (
        <BellSimpleIcon className="size-[18px]" />
      )}
      <span>{label}</span>
    </Button>
  )
}
