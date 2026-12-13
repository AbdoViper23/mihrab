'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { signupSchema, type SignupInput } from '@/core/schemas/auth'
import { signUpAction } from '@/features/auth/actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AuthCard, AuthField, AuthSwitch } from './auth-card'

interface SignupFormProps {
  nextPath?: string
}

export function SignupForm({ nextPath }: SignupFormProps) {
  const t = useTranslations('auth')
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const form = useForm<SignupInput>({
    resolver: zodResolver(signupSchema),
    defaultValues: { displayName: '', email: '', password: '' },
  })

  function onSubmit(values: SignupInput) {
    startTransition(async () => {
      const result = await signUpAction({ ...values, next: nextPath })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(t('signup.success'))
      router.push(result.data.redirectTo)
      router.refresh()
    })
  }

  const { errors } = form.formState

  return (
    <div className="flex flex-col">
      <AuthCard title={t('signup.title')} subtitle={t('signup.subtitle')}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-3.5" noValidate>
          <AuthField
            id="displayName"
            label={t('signup.displayNameLabel')}
            error={errors.displayName?.message}
          >
            <Input
              id="displayName"
              type="text"
              autoComplete="name"
              placeholder={t('signup.displayNamePlaceholder')}
              aria-invalid={errors.displayName ? true : undefined}
              aria-describedby={errors.displayName ? 'displayName-error' : undefined}
              {...form.register('displayName')}
            />
          </AuthField>

          <AuthField id="email" label={t('signup.emailLabel')} error={errors.email?.message}>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder={t('signup.emailPlaceholder')}
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={errors.email ? 'email-error' : undefined}
              {...form.register('email')}
            />
          </AuthField>

          <AuthField id="password" label={t('signup.passwordLabel')} error={errors.password?.message}>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              placeholder={t('signup.passwordPlaceholder')}
              aria-invalid={errors.password ? true : undefined}
              aria-describedby={errors.password ? 'password-error' : undefined}
              {...form.register('password')}
            />
          </AuthField>

          <Button type="submit" size="lg" className="mt-1.5 w-full" disabled={isPending}>
            {isPending ? t('signup.submitting') : t('signup.submit')}
          </Button>
        </form>
      </AuthCard>

      <AuthSwitch
        prompt={t('signup.hasAccount')}
        href={nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : '/login'}
        label={t('signup.signInLink')}
      />
    </div>
  )
}
