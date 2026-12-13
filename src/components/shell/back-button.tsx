'use client'

import { useRouter } from 'next/navigation'
import { CaretLeftIcon } from '@phosphor-icons/react/dist/ssr'
import { cn } from '@/lib/utils'

/** Goes back in history, or to `fallback` when the page was opened directly. */
export function BackButton({
  label,
  className,
  fallback = '/',
}: {
  label: string
  className?: string
  fallback?: string
}) {
  const router = useRouter()
  return (
    <button
      type="button"
      aria-label={label}
      className={className}
      onClick={() => {
        if (window.history.length > 1) router.back()
        else router.push(fallback)
      }}
    >
      <CaretLeftIcon className={cn('size-6 rtl:-scale-x-100')} />
    </button>
  )
}
