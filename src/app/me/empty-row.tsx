import Link from 'next/link'
import { CaretRightIcon } from '@phosphor-icons/react/dist/ssr'
import type { PhosphorIcon } from '@/components/social/empty-state'

/** Compact empty state as a list row: tinted icon tile, title, hint, and where to go next. */
export function EmptyRow({
  icon: IconComponent,
  title,
  body,
  href,
}: {
  icon: PhosphorIcon
  title: string
  body: string
  href: string
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 px-4 py-2 text-ink transition-colors hover:bg-black/[0.025] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
    >
      <span
        aria-hidden="true"
        className="grid size-14 shrink-0 place-items-center rounded-[8px] bg-tint text-ink"
      >
        <IconComponent className="size-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-name font-semibold leading-[1.35]">{title}</span>
        <span className="mt-0.5 block text-meta text-ink-2">{body}</span>
      </span>
      <CaretRightIcon aria-hidden="true" className="size-[18px] shrink-0 text-ink-2 rtl:-scale-x-100" />
    </Link>
  )
}
