'use client'

import { useTranslations } from 'next-intl'
import { BellPlus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'

interface FollowMosqueButtonProps {
  mosqueId: string
  size?: 'sm' | 'default'
}

/**
 * Stub button — Task A8 wires this to mosque_follows and live Realtime notifications.
 */
export function FollowMosqueButton({ mosqueId, size = 'default' }: FollowMosqueButtonProps) {
  const t = useTranslations('mosques')

  return (
    <Button
      type="button"
      variant="default"
      size={size}
      data-mosque-id={mosqueId}
      onClick={() => {
        toast.info(t('followComingSoon'))
      }}
    >
      <BellPlus className="size-4" />
      <span>{t('follow')}</span>
    </Button>
  )
}
