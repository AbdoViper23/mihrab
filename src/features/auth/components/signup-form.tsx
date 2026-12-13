'use client'

import { useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { signupSchema, type SignupInput } from '@/core/schemas/auth'
import { signUpAction } from '@/features/auth/actions'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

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

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6 py-6 lg:py-0">
      <Card>
        <CardHeader className="text-start">
          <CardTitle className="text-2xl">{t('signup.title')}</CardTitle>
          <CardDescription>{t('signup.subtitle')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
            <div className="flex flex-col gap-2">
              <Label htmlFor="displayName">{t('signup.displayNameLabel')}</Label>
              <Input
                id="displayName"
                type="text"
                autoComplete="name"
                placeholder={t('signup.displayNamePlaceholder')}
                {...form.register('displayName')}
              />
              {form.formState.errors.displayName && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.displayName.message}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="email">{t('signup.emailLabel')}</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder={t('signup.emailPlaceholder')}
                {...form.register('email')}
              />
              {form.formState.errors.email && (
                <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="password">{t('signup.passwordLabel')}</Label>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                placeholder={t('signup.passwordPlaceholder')}
                {...form.register('password')}
              />
              {form.formState.errors.password && (
                <p className="text-xs text-destructive">{form.formState.errors.password.message}</p>
              )}
            </div>

            <Button type="submit" className="mt-2 w-full" disabled={isPending}>
              {isPending ? t('signup.submitting') : t('signup.submit')}
            </Button>
          </form>
        </CardContent>
        <CardFooter className="justify-center gap-1 text-sm text-muted-foreground">
          <span>{t('signup.hasAccount')}</span>
          <Link
            href={nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : '/login'}
            className="font-medium text-primary hover:underline">
            {t('signup.signInLink')}
          </Link>
        </CardFooter>
      </Card>
    </div>
  )
}
