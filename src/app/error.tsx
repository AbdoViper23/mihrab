'use client'

import { useEffect, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { RotateCcw } from 'lucide-react'
import { BrandSymbol } from '@/components/shell/brand-mark'
import { Button } from '@/components/ui/button'

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const t = useTranslations('common.error')
  const router = useRouter()
  const [retrying, startRetry] = useTransition()

  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <section className="mx-auto flex max-w-lg flex-col items-center gap-5 py-16 text-center">
      <BrandSymbol variant="full" className="size-20 opacity-60 grayscale" />
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
        <p className="text-muted-foreground">{t('description')}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {/* Most errors here come from the server (e.g. a dropped connection): re-run the
            server render, not just the client boundary, or "retry" shows the same error. */}
        <Button
          type="button"
          disabled={retrying}
          onClick={() =>
            startRetry(() => {
              router.refresh()
              reset()
            })
          }
        >
          <RotateCcw className={retrying ? 'size-4 animate-spin' : 'size-4'} />
          <span>{t('retry')}</span>
        </Button>
        <Button asChild variant="outline">
          <Link href="/">{t('home')}</Link>
        </Button>
      </div>
    </section>
  )
}
