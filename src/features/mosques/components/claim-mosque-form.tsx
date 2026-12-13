'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { useTranslations } from 'next-intl'
import { ShieldCheckIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { toast } from 'sonner'
import { claimMosqueAction } from '@/features/mosques/actions'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

interface ClaimMosqueFormProps {
  mosqueId: string
  mosqueName: string
  mosqueSlug: string
}

export function ClaimMosqueForm({ mosqueId, mosqueName, mosqueSlug }: ClaimMosqueFormProps) {
  const router = useRouter()
  const t = useTranslations('mosques')
  const [isPending, startTransition] = useTransition()
  const [alreadyClaimed, setAlreadyClaimed] = useState(false)

  const { register, handleSubmit } = useForm<{ message: string }>({
    defaultValues: { message: '' },
  })

  function onSubmit(values: { message: string }) {
    startTransition(async () => {
      const res = await claimMosqueAction(
        { mosque_id: mosqueId, message: values.message },
        mosqueSlug,
      )

      if (!res.ok) {
        if (res.code === 'ALREADY_CLAIMED') {
          setAlreadyClaimed(true)
          toast.error(t('claim.alreadyClaimedToast'))
          return
        }
        toast.error(res.error)
        return
      }

      toast.success(t('claim.success'))
      router.push(`/manage/mosques/${res.data.mosqueId}`)
    })
  }

  if (alreadyClaimed) {
    return (
      <section className="border-b border-line last:border-b-0">
        <div className="flex flex-col gap-1 py-4 text-start">
          <div className="flex items-center gap-2 text-ink">
            <WarningCircleIcon className="size-5 shrink-0" />
            <h3 className="text-heading font-semibold leading-snug text-ink">{t('claim.alreadyClaimedTitle')}</h3>
          </div>
          <p className="text-small text-ink-2">{t('claim.alreadyClaimedDescription')}</p>
        </div>
        <div className="pb-5">
          <Button asChild variant="outline">
            <Link href={`/mosques/${mosqueSlug}`}>{t('claim.backToMosque')}</Link>
          </Button>
        </div>
      </section>
    )
  }

  return (
    <section className="border-b border-line last:border-b-0">
      <div className="flex flex-col gap-1 py-4 text-start">
        <h2 className="sr-only">{t('claim.title', { name: mosqueName })}</h2>
        <p className="flex items-start gap-2 text-small text-ink-2">
          <ShieldCheckIcon aria-hidden="true" className="mt-0.5 size-[18px] shrink-0 text-ink" />
          <span>{t('claim.subtitle')}</span>
        </p>
      </div>
      <div className="pb-5">
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="claim-message">{t('claim.messageLabel')}</Label>
            <Textarea
              id="claim-message"
              rows={3}
              placeholder={t('claim.messagePlaceholder')}
              {...register('message')}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <Button asChild variant="ghost" type="button">
              <Link href={`/mosques/${mosqueSlug}`}>{t('claim.backToMosque')}</Link>
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? t('claim.submitting') : t('claim.submit')}
            </Button>
          </div>
        </form>
      </div>
    </section>
  )
}
