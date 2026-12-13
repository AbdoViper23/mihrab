'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import {
  BuildingsIcon,
  ChalkboardTeacherIcon,
  HandHeartIcon,
  UserIcon,
} from '@phosphor-icons/react'
import type { Icon } from '@phosphor-icons/react'
import { loginSchema, type LoginInput } from '@/core/schemas/auth'
import { demoLoginAction, loginAction, type DemoRole } from '@/features/auth/actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AuthCard, AuthField, AuthSwitch } from './auth-card'

interface LoginFormProps {
  nextPath?: string
  demoMode: boolean
}

const DEMO_ROLES: { role: DemoRole; labelKey: 'admin' | 'teacher' | 'parent' | 'member'; icon: Icon }[] = [
  { role: 'admin', labelKey: 'admin', icon: BuildingsIcon },
  { role: 'teacher', labelKey: 'teacher', icon: ChalkboardTeacherIcon },
  { role: 'parent', labelKey: 'parent', icon: HandHeartIcon },
  { role: 'user', labelKey: 'member', icon: UserIcon },
]

export function LoginForm({ nextPath, demoMode }: LoginFormProps) {
  const t = useTranslations('auth')
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [demoLoadingRole, setDemoLoadingRole] = useState<DemoRole | null>(null)

  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  function onSubmit(values: LoginInput) {
    startTransition(async () => {
      const result = await loginAction({ ...values, next: nextPath })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(t('login.success'))
      router.push(result.data.redirectTo)
      router.refresh()
    })
  }

  function handleDemoLogin(role: DemoRole) {
    setDemoLoadingRole(role)
    startTransition(async () => {
      const result = await demoLoginAction(role, nextPath)
      setDemoLoadingRole(null)
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(t('login.success'))
      router.push(result.data.redirectTo)
      router.refresh()
    })
  }

  const { errors } = form.formState

  return (
    <div className="flex flex-col">
      <AuthCard title={t('login.title')} subtitle={t('login.subtitle')}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-3.5" noValidate>
          <AuthField id="email" label={t('login.emailLabel')} error={errors.email?.message}>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder={t('login.emailPlaceholder')}
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={errors.email ? 'email-error' : undefined}
              {...form.register('email')}
            />
          </AuthField>

          <AuthField id="password" label={t('login.passwordLabel')} error={errors.password?.message}>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder={t('login.passwordPlaceholder')}
              aria-invalid={errors.password ? true : undefined}
              aria-describedby={errors.password ? 'password-error' : undefined}
              {...form.register('password')}
            />
          </AuthField>

          <Button type="submit" size="lg" className="mt-1.5 w-full" disabled={isPending}>
            {isPending && !demoLoadingRole ? t('login.submitting') : t('login.submit')}
          </Button>
        </form>

        {demoMode && (
          <section aria-labelledby="demo-heading" className="mt-6">
            <div className="flex items-center gap-3" aria-hidden="true">
              <span className="h-px flex-1 bg-line" />
              <span className="text-meta font-semibold uppercase tracking-wide text-ink-2">{t('or')}</span>
              <span className="h-px flex-1 bg-line" />
            </div>
            <h2 id="demo-heading" className="mt-4 text-center text-name font-semibold">
              {t('demo.heading')}
            </h2>
            <p className="mt-0.5 text-center text-meta text-ink-2">{t('demo.description')}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {DEMO_ROLES.map(({ role, labelKey, icon: Icon }) => (
                <Button
                  key={role}
                  type="button"
                  variant="secondary"
                  className="h-10 min-w-0 justify-start gap-2 px-2.5"
                  disabled={isPending}
                  onClick={() => handleDemoLogin(role)}
                >
                  <Icon aria-hidden="true" className="size-5" />
                  <span className="truncate">
                    {demoLoadingRole === role ? t('demo.signingIn') : t(`demo.${labelKey}`)}
                  </span>
                </Button>
              ))}
            </div>
          </section>
        )}
      </AuthCard>

      <AuthSwitch
        prompt={t('login.noAccount')}
        href={nextPath ? `/signup?next=${encodeURIComponent(nextPath)}` : '/signup'}
        label={t('login.createAccount')}
      />
    </div>
  )
}
