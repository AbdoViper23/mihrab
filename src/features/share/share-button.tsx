'use client'

import { useTranslations } from 'next-intl'
import { PaperPlaneTiltIcon } from '@phosphor-icons/react/dist/ssr'
import { toast } from 'sonner'
import { buildWhatsAppShareUrl } from '@/core/lessons'
import { cn } from '@/lib/utils'

export interface ShareButtonProps {
  title: string
  /** Absolute or app-relative URL (`/lessons/…` is resolved against the current origin). */
  url: string
  /** Extra line for the share sheet / WhatsApp message; defaults to the title. */
  text?: string
  /** icon = 44px round icon button (feed actions); button = labelled secondary button. */
  variant?: 'icon' | 'button'
  className?: string
}

function absolute(url: string): string {
  try {
    return new URL(url, window.location.origin).toString()
  } catch {
    return url
  }
}

/**
 * Native share sheet where available (phones). Otherwise copies the link and offers
 * WhatsApp from the toast; if the clipboard is blocked, opens WhatsApp directly.
 */
export function ShareButton({ title, url, text, variant = 'icon', className }: ShareButtonProps) {
  const t = useTranslations('common.actions')

  async function onClick() {
    const href = absolute(url)
    const message = text ?? title

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text: message, url: href })
        return
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return
        // Fall through to the copy fallback.
      }
    }

    const whatsapp = buildWhatsAppShareUrl(message, href)
    try {
      await navigator.clipboard.writeText(href)
      toast(t('linkCopied'), {
        action: {
          label: t('whatsapp'),
          onClick: () => window.open(whatsapp, '_blank', 'noopener,noreferrer'),
        },
      })
    } catch {
      window.open(whatsapp, '_blank', 'noopener,noreferrer')
    }
  }

  if (variant === 'button') {
    return (
      <button
        type="button"
        onClick={() => void onClick()}
        className={cn(
          'inline-flex h-9 items-center justify-center gap-1.5 rounded-[8px] bg-secondary px-4 text-small font-semibold text-ink transition-colors hover:bg-[#e3e3e3] active:opacity-70',
          className,
        )}
      >
        <PaperPlaneTiltIcon className="size-[18px] rtl:-scale-x-100" />
        <span>{t('share')}</span>
      </button>
    )
  }

  return (
    <button
      type="button"
      aria-label={t('share')}
      onClick={() => void onClick()}
      className={cn(
        'grid size-11 place-items-center rounded-full text-ink transition-colors hover:bg-black/5 active:opacity-70',
        className,
      )}
    >
      <PaperPlaneTiltIcon className="size-6 rtl:-scale-x-100" />
    </button>
  )
}
