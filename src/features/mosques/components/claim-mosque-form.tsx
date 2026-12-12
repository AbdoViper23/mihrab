'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { useTranslations } from 'next-intl'
import { AlertCircle, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { claimMosqueAction } from '@/features/mosques/actions'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
      <Card className="border-amber-300/70">
        <CardHeader className="text-start">
          <div className="flex items-center gap-2 text-amber-700">
            <AlertCircle className="size-5 shrink-0" />
            <CardTitle className="text-lg">{t('claim.alreadyClaimedTitle')}</CardTitle>
          </div>
          <CardDescription>{t('claim.alreadyClaimedDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline">
            <Link href={`/mosques/${mosqueSlug}`}>{t('claim.backToMosque')}</Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="text-start">
        <div className="flex items-center gap-2 text-primary">
          <ShieldCheck className="size-5 shrink-0" />
          <CardTitle className="text-xl">{t('claim.title', { name: mosqueName })}</CardTitle>
        </div>
        <CardDescription>{t('claim.subtitle')}</CardDescription>
      </CardHeader>
      <CardContent>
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
      </CardContent>
    </Card>
  )
}
