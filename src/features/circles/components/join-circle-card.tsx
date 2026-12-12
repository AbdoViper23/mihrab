'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Loader2, UserCheck } from 'lucide-react'
import { toast } from 'sonner'
import { acceptInviteAction } from '@/features/circles/actions'
import { Button } from '@/components/ui/button'

export interface AcceptInviteButtonProps {
  code: string
}

export function AcceptInviteButton({ code }: AcceptInviteButtonProps) {
  const router = useRouter()
  const t = useTranslations('circles.join')
  const [isPending, startTransition] = useTransition()

  const handleAccept = () => {
    startTransition(async () => {
      const res = await acceptInviteAction(code)
      if (!res.ok) {
        if (res.code === 'INVALID_CODE') {
          toast.error(t('invalidDescription'))
        } else if (res.code === 'EXPIRED') {
          toast.error(t('expiredDescription'))
        } else if (res.code === 'ALREADY_USED') {
          toast.error(t('usedDescription'))
        } else {
          toast.error(res.error)
        }
        return
      }

      toast.success(t('joined'))
      router.push(res.data.redirectTo)
      router.refresh()
    })
  }

  return (
    <Button
      type="button"
      onClick={handleAccept}
      disabled={isPending}
      className="w-full"
    >
      {isPending ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <UserCheck className="size-4" />
      )}
      <span>{isPending ? t('accepting') : t('acceptButton')}</span>
    </Button>
  )
}
