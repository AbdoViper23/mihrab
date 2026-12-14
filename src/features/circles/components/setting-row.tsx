'use client'

import type { ReactNode } from 'react'
import type { Icon } from '@phosphor-icons/react'
import { Switch } from '@/components/ui/switch'

/** A labelled switch with a one-line explanation (the whole row toggles). */
export function SettingRow({
  id,
  icon: RowIcon,
  label,
  hint,
  badge,
  checked,
  onCheckedChange,
}: {
  id: string
  icon: Icon
  label: string
  hint: string
  badge?: ReactNode
  checked: boolean
  onCheckedChange: (next: boolean) => void
}) {
  return (
    <div className="flex items-start gap-3 border-b border-line py-3.5 last:border-b-0">
      <RowIcon aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-ink" />
      <div className="min-w-0 flex-1 text-start">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <label htmlFor={id} className="cursor-pointer text-name font-semibold text-ink">
            {label}
          </label>
          {badge}
        </div>
        <p id={`${id}-hint`} className="mt-0.5 text-small text-ink-2">
          {hint}
        </p>
      </div>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        aria-describedby={`${id}-hint`}
        className="mt-0.5"
      />
    </div>
  )
}
