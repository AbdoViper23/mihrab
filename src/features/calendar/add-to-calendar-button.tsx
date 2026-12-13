'use client'

import { useTranslations } from 'next-intl'
import { CalendarPlusIcon } from '@phosphor-icons/react/dist/ssr'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

export interface AddToCalendarButtonProps {
  /** The .ics text, from buildSeriesIcs / buildEventIcs in src/core/ics.ts. */
  ics: string
  /** Download name; `.ics` is appended when missing. */
  filename: string
  /** icon = 44px round icon button (feed actions); button = labelled secondary button. */
  variant?: 'icon' | 'button'
  /** Overrides the button text (variant="button"). */
  label?: string
  className?: string
}

function safeFilename(name: string): string {
  const base = name.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'event'
  return base.toLowerCase().endsWith('.ics') ? base : `${base}.ics`
}

/** Downloads an .ics file; phones and desktop calendars offer to add it. */
export function AddToCalendarButton({
  ics,
  filename,
  variant = 'icon',
  label,
  className,
}: AddToCalendarButtonProps) {
  const t = useTranslations('common.actions')

  function onClick() {
    try {
      const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' })
      const href = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = href
      link.download = safeFilename(filename)
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(href), 10_000)
      toast(t('calendarDownloaded'))
    } catch {
      toast.error(t('calendarFailed'))
    }
  }

  if (variant === 'button') {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cn(
          'inline-flex h-9 items-center justify-center gap-1.5 rounded-[8px] bg-secondary px-4 text-small font-semibold text-ink transition-colors hover:bg-[#e3e3e3] active:opacity-70',
          className,
        )}
      >
        <CalendarPlusIcon className="size-[18px]" />
        <span>{label ?? t('addToCalendar')}</span>
      </button>
    )
  }

  return (
    <button
      type="button"
      aria-label={label ?? t('addToCalendar')}
      onClick={onClick}
      className={cn(
        'grid size-11 place-items-center rounded-full text-ink transition-colors hover:bg-black/5 active:opacity-70',
        className,
      )}
    >
      <CalendarPlusIcon className="size-6" />
    </button>
  )
}
