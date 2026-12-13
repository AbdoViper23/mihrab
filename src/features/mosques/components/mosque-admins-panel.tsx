'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { useTranslations } from 'next-intl'
import { ShieldIcon, TrashIcon, UserPlusIcon } from '@phosphor-icons/react'
import { toast } from 'sonner'
import type { MosqueAdminMember } from '@/core/mosques'
import { addMosqueAdminAction, removeMosqueAdminAction } from '@/features/mosques/actions'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface MosqueAdminsPanelProps {
  mosqueId: string
  admins: MosqueAdminMember[]
  isOwner: boolean
}

export function MosqueAdminsPanel({ mosqueId, admins, isOwner }: MosqueAdminsPanelProps) {
  const router = useRouter()
  const t = useTranslations('mosques')
  const [isPending, startTransition] = useTransition()

  const { register, handleSubmit, reset } = useForm<{ email: string }>({
    defaultValues: { email: '' },
  })

  function onAdd(values: { email: string }) {
    startTransition(async () => {
      const res = await addMosqueAdminAction({
        mosque_id: mosqueId,
        email: values.email,
      })

      if (!res.ok) {
        if (res.code === 'USER_NOT_FOUND') {
          toast.error(t('manage.admins.userNotFound'))
          return
        }
        toast.error(res.error)
        return
      }

      toast.success(t('manage.admins.added'))
      reset()
      router.refresh()
    })
  }

  function onRemove(userId: string) {
    startTransition(async () => {
      const res = await removeMosqueAdminAction(mosqueId, userId)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success(t('manage.admins.removed'))
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="border-b border-line last:border-b-0">
        <div className="flex flex-col gap-1 py-4 text-start">
          <h3 className="text-heading font-semibold leading-snug text-ink flex items-center gap-2">
            <ShieldIcon className="size-5 text-primary" />
            <span>{t('manage.admins.title')}</span>
          </h3>
          <p className="text-small text-ink-2">{t('manage.admins.description')}</p>
        </div>
        <div className="pb-5 flex flex-col gap-2">
          {admins.map((member) => (
            <div
              key={member.user_id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3.5 py-2.5"
            >
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-foreground">{member.display_name}</span>
                <Badge variant={member.role === 'owner' ? 'default' : 'secondary'}>
                  {t(`manage.role.${member.role}`)}
                </Badge>
              </div>
              {isOwner && member.role !== 'owner' && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isPending}
                  onClick={() => onRemove(member.user_id)}
                  className="text-destructive hover:text-destructive"
                >
                  <TrashIcon className="size-4" />
                  <span>{t('manage.admins.removeButton')}</span>
                </Button>
              )}
            </div>
          ))}
        </div>
      </section>

      {isOwner ? (
        <section className="border-b border-line last:border-b-0">
          <div className="flex flex-col gap-1 py-4 text-start">
            <h3 className="text-heading font-semibold leading-snug text-ink flex items-center gap-2">
              <UserPlusIcon className="size-4 text-primary" />
              <span>{t('manage.admins.addTitle')}</span>
            </h3>
            <p className="text-small text-ink-2">{t('manage.admins.addDescription')}</p>
          </div>
          <div className="pb-5">
            <form
              onSubmit={handleSubmit(onAdd)}
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
            >
              <div className="flex flex-1 flex-col gap-1.5">
                <Label htmlFor="admin-email">{t('manage.admins.emailLabel')}</Label>
                <Input
                  id="admin-email"
                  type="email"
                  placeholder={t('manage.admins.emailPlaceholder')}
                  {...register('email', { required: true })}
                />
              </div>
              <Button type="submit" disabled={isPending} className="shrink-0">
                {isPending ? t('manage.admins.adding') : t('manage.admins.addButton')}
              </Button>
            </form>
          </div>
        </section>
      ) : (
        <p className="text-sm text-muted-foreground">{t('manage.admins.ownerOnly')}</p>
      )}
    </div>
  )
}
