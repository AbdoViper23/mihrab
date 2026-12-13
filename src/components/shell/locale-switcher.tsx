'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { setLocaleAction } from '@/i18n/actions'
import type { Locale } from '@/i18n/config'
import { Button } from '@/components/ui/button'

export function LocaleSwitcher() {
  const locale = useLocale() as Locale
  const t = useTranslations('common.nav')
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const nextLocale: Locale = locale === 'en' ? 'ar' : 'en'

  function handleToggle() {
    startTransition(async () => {
      await setLocaleAction(nextLocale)
      router.refresh()
    })
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={isPending}
      onClick={handleToggle}
      aria-label={t('switchLanguage')}
      className="h-9 min-w-10 px-3 font-semibold"
    >
      {locale === 'en' ? 'ع' : 'EN'}
    </Button>
  )
}
