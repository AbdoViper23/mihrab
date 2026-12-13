import type { ReactNode } from 'react'
import type { Icon } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'

/** Any Phosphor icon component (from `@phosphor-icons/react` or its `/dist/ssr` entry). */
export type PhosphorIcon = Icon

export interface EmptyStateProps {
  icon: PhosphorIcon
  title: string
  body?: string
  /** Usually a Button (e.g. "Explore mosques"). */
  action?: ReactNode
  className?: string
}

/**
 * Designed empty state for lists (concept-final `.dempty`). No 'use client', so a server
 * page can pass an icon component from `@phosphor-icons/react/dist/ssr` straight in.
 */
export function EmptyState({ icon: IconComponent, title, body, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center px-8 py-10 text-center', className)}>
      <IconComponent aria-hidden="true" className="mb-2.5 size-8 text-ink-2" />
      <h3 className="text-heading font-semibold text-ink">{title}</h3>
      {body && <p className="mt-1 max-w-sm text-small text-ink-2">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
