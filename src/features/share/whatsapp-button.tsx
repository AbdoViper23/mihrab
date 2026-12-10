'use client'

import { useTranslations } from 'next-intl'
import { Share2 } from 'lucide-react'
import { buildWhatsAppShareUrl } from '@/core/lessons'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export interface WhatsAppShareButtonProps {
  text: string
  url: string
  label?: string
  size?: 'sm' | 'default'
  className?: string
}

export function WhatsAppShareButton({
  text,
  url,
  label,
  size = 'default',
  className,
}: WhatsAppShareButtonProps) {
  const t = useTranslations('lessons.share')
  const href = buildWhatsAppShareUrl(text, url)

  return (
    <Button
      asChild
      variant="outline"
      size={size}
      className={cn(
        'border-emerald-700/30 text-emerald-800 hover:bg-emerald-50 hover:text-emerald-900',
        className,
      )}
    >
      <a href={href} target="_blank" rel="noopener noreferrer">
        <Share2 className="size-4" />
        <span>{label ?? t('button')}</span>
      </a>
    </Button>
  )
}
