'use client'

import { useState, useTransition } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { BellPlus, BellRing } from 'lucide-react'
import { toast } from 'sonner'
import { toggleFollowMosqueAction } from '@/features/mosques/actions'
import { Button } from '@/components/ui/button'

interface FollowMosqueButtonProps {
  mosqueId: string
  mosqueSlug?: string
  initialFollowing?: boolean
  isAuthenticated?: boolean
  size?: 'sm' | 'default'
}

export function FollowMosqueButton({
  mosqueId,
  mosqueSlug,
  initialFollowing = false,
  isAuthenticated = false,
  size = 'default',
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

  return (
    <Button
      type="button"
      variant={following ? 'secondary' : 'default'}
      size={size}
      disabled={isPending}
      data-mosque-id={mosqueId}
      aria-pressed={following}
      onClick={handleClick}
    >
      {following ? (
        <>
          <BellRing className="size-4 text-primary" />
          <span>{t('following')}</span>
        </>
      ) : (
        <>
          <BellPlus className="size-4" />
          <span>{t('follow')}</span>
        </>
      )}
    </Button>
  )
}
