import type { ReactNode } from 'react'
import {
  BookOpenTextIcon,
  CalendarCheckIcon,
  ChalkboardTeacherIcon,
  ChatsCircleIcon,
  ExamIcon,
  FireIcon,
  UsersThreeIcon,
} from '@phosphor-icons/react/dist/ssr'
import type { CircleType } from '@/core/circles'
import { MosqueAvatar } from '@/components/social/mosque-avatar'
import type { PhosphorIcon } from '@/components/social/empty-state'
import { cn } from '@/lib/utils'
import type { CircleFeature } from '../settings'

/** Shared, hook-free building blocks for the circles screens (server and client). */

export const CIRCLE_TYPE_ICON: Record<CircleType, PhosphorIcon> = {
  learning: ChalkboardTeacherIcon,
  friends: UsersThreeIcon,
}

export const FEATURE_ICON: Record<CircleFeature, PhosphorIcon> = {
  attendance: CalendarCheckIcon,
  progress: BookOpenTextIcon,
  grades: ExamIcon,
  parentChat: ChatsCircleIcon,
  groupChat: ChatsCircleIcon,
  heatmap: FireIcon,
}

/** Centred column used by every circles screen. */
export function CircleColumn({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('mx-auto w-full max-w-[680px]', className)}>{children}</div>
}

/** Monogram avatar for a circle or a person (same visual language as mosque avatars). */
export function CircleAvatar({
  name,
  size = 48,
  ring = 'none',
  className,
}: {
  name: string
  size?: number
  ring?: 'fresh' | 'seen' | 'none'
  className?: string
}) {
  return <MosqueAvatar name={name} size={size} ring={ring} className={className} />
}

/** Small pill: circle type with its icon. */
export function TypeChip({ type, label, className }: { type: CircleType; label: string; className?: string }) {
  const Icon = CIRCLE_TYPE_ICON[type]
  return (
    <span
      className={cn(
        'inline-flex h-6 shrink-0 items-center gap-1 rounded-full bg-fill px-2.5 text-meta font-medium text-ink',
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-3.5" />
      {label}
    </span>
  )
}

/** Plain meta pill (role, counts). */
export function MetaChip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 shrink-0 items-center gap-1 rounded-full border border-line px-2.5 text-meta font-medium text-ink-2',
        className,
      )}
    >
      {children}
    </span>
  )
}

/** Section heading (concept `.sec-h`). */
export function SectionHeading({
  children,
  aside,
  className,
  id,
}: {
  children: ReactNode
  aside?: ReactNode
  className?: string
  id?: string
}) {
  return (
    <div className={cn('flex items-baseline justify-between gap-3 px-4 pb-2 pt-5', className)}>
      <h2 id={id} className="text-heading font-semibold text-ink">
        {children}
      </h2>
      {aside}
    </div>
  )
}
