'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { useTranslations } from 'next-intl'
import { Shield, Trash2, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import type { MosqueAdminMember } from '@/core/mosques'
import { addMosqueAdminAction, removeMosqueAdminAction } from '@/features/mosques/actions'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
      <Card>
        <CardHeader className="text-start">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Shield className="size-5 text-primary" />
            <span>{t('manage.admins.title')}</span>
          </CardTitle>
          <CardDescription>{t('manage.admins.description')}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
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
                  <Trash2 className="size-4" />
                  <span>{t('manage.admins.removeButton')}</span>
                </Button>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      {isOwner ? (
        <Card>
          <CardHeader className="text-start">
            <CardTitle className="flex items-center gap-2 text-base">
              <UserPlus className="size-4 text-primary" />
              <span>{t('manage.admins.addTitle')}</span>
            </CardTitle>
            <CardDescription>{t('manage.admins.addDescription')}</CardDescription>
          </CardHeader>
          <CardContent>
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
          </CardContent>
        </Card>
      ) : (
        <p className="text-sm text-muted-foreground">{t('manage.admins.ownerOnly')}</p>
      )}
    </div>
  )
}
