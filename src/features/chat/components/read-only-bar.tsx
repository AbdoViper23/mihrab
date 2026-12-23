import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ChatsCircleIcon, MegaphoneSimpleIcon } from '@phosphor-icons/react/dist/ssr'

/**
 * Bottom of an announcement chat for parents and students: says plainly who posts here and
 * gives the way to talk: the private thread with the teachers about each child.
 */
export function ReadOnlyBar({
  circleId,
  childThreads,
}: {
  circleId: string
  childThreads: Array<{ id: string; display_name: string }>
}) {
  const t = useTranslations('chat.readOnly')
  return (
    <div className="shrink-0 border-t border-line bg-background px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
      <div className="flex items-start gap-3 text-start">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-tint text-ink">
          <MegaphoneSimpleIcon aria-hidden="true" className="size-5 rtl:-scale-x-100" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-name font-semibold text-ink">{t('title')}</p>
          <p className="text-small text-ink-2">{t('body')}</p>
        </div>
      </div>
      {childThreads.length > 0 && (
        <div className="mt-3 grid gap-2">
          {childThreads.map((child) => (
            <Link
              key={child.id}
              href={`/circles/${circleId}/students/${child.id}/chat`}
              className="flex h-12 items-center justify-center gap-2 rounded-full bg-ink px-4 text-name font-semibold text-on-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <ChatsCircleIcon aria-hidden="true" className="size-5" weight="fill" />
              <span className="truncate">{t('messageTeacher', { student: child.display_name })}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
