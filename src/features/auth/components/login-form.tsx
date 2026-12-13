'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { Building2, GraduationCap, HeartHandshake, User } from 'lucide-react'
import { loginSchema, type LoginInput } from '@/core/schemas/auth'
import { demoLoginAction, loginAction, type DemoRole } from '@/features/auth/actions'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface LoginFormProps {
  nextPath?: string
  demoMode: boolean
}

const DEMO_ROLES: { role: DemoRole; labelKey: 'admin' | 'teacher' | 'parent' | 'member'; icon: typeof User }[] = [
  { role: 'admin', labelKey: 'admin', icon: Building2 },
  { role: 'teacher', labelKey: 'teacher', icon: GraduationCap },
  { role: 'parent', labelKey: 'parent', icon: HeartHandshake },
  { role: 'user', labelKey: 'member', icon: User },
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

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6 py-6 lg:py-0">
      <Card>
        <CardHeader className="text-start">
          <CardTitle className="text-2xl">{t('login.title')}</CardTitle>
          <CardDescription>{t('login.subtitle')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
            <div className="flex flex-col gap-2">
              <Label htmlFor="email">{t('login.emailLabel')}</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder={t('login.emailPlaceholder')}
                {...form.register('email')}
              />
              {form.formState.errors.email && (
                <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="password">{t('login.passwordLabel')}</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder={t('login.passwordPlaceholder')}
                {...form.register('password')}
              />
              {form.formState.errors.password && (
                <p className="text-xs text-destructive">{form.formState.errors.password.message}</p>
              )}
            </div>

            <Button type="submit" className="mt-2 w-full" disabled={isPending}>
              {isPending && !demoLoadingRole ? t('login.submitting') : t('login.submit')}
            </Button>
          </form>
        </CardContent>
        <CardFooter className="justify-center gap-1 text-sm text-muted-foreground">
          <span>{t('login.noAccount')}</span>
          <Link
            href={nextPath ? `/signup?next=${encodeURIComponent(nextPath)}` : '/signup'}
            className="font-medium text-primary hover:underline">
            {t('login.createAccount')}
          </Link>
        </CardFooter>
      </Card>

      {demoMode && (
        <Card className="border-primary/20 bg-primary/[0.02]">
          <CardHeader className="pb-3 text-start">
            <CardTitle className="text-base">{t('demo.heading')}</CardTitle>
            <CardDescription>{t('demo.description')}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2.5">
              {DEMO_ROLES.map(({ role, labelKey, icon: Icon }) => (
                <Button
                  key={role}
                  type="button"
                  variant="outline"
                  className="justify-start gap-2"
                  disabled={isPending}
                  onClick={() => handleDemoLogin(role)}
                >
                  <Icon className="size-4 text-primary" />
                  <span>
                    {demoLoadingRole === role ? t('demo.signingIn') : t(`demo.${labelKey}`)}
                  </span>
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
