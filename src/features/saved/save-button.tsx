'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { BookmarkSimpleIcon } from '@phosphor-icons/react/dist/ssr'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { toggleSaved, useSaved, type SavedItem } from './saved-store'

export interface SaveButtonProps {
  item: SavedItem
  /** icon = 44px round icon button (feed actions); button = labelled secondary button. */
  variant?: 'icon' | 'button'
  className?: string
}

/** Bookmark toggle; saved items live on this device (see useSaved). Works for guests too. */
export function SaveButton({ item, variant = 'icon', className }: SaveButtonProps) {
  const t = useTranslations('common.actions')
  const { isSaved } = useSaved()
  const saved = isSaved(item.key)
  const [popped, setPopped] = useState(false)

  function onClick() {
    const nowSaved = toggleSaved(item)
    setPopped(nowSaved)
    toast(nowSaved ? t('saved') : t('removedFromSaved'))
  }

  const icon = (
    <BookmarkSimpleIcon
      weight={saved ? 'fill' : 'regular'}
      className={cn(variant === 'icon' ? 'size-6' : 'size-[18px]', saved && popped && 'animate-pop')}
    />
  )

  if (variant === 'button') {
    return (
      <button
        type="button"
        aria-pressed={saved}
        onClick={onClick}
        className={cn(
          'inline-flex h-9 items-center justify-center gap-1.5 rounded-[8px] bg-secondary px-4 text-small font-semibold text-ink transition-colors hover:bg-[#e3e3e3] active:opacity-70',
          className,
        )}
      >
        {icon}
        <span>{saved ? t('saved') : t('save')}</span>
      </button>
    )
  }

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? t('unsave') : t('save')}
      onClick={onClick}
      className={cn(
        'grid size-11 place-items-center rounded-full text-ink transition-colors hover:bg-black/5 active:opacity-70',
        className,
      )}
    >
      {icon}
    </button>
  )
}
