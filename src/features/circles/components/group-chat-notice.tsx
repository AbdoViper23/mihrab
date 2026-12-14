import { useTranslations } from 'next-intl'
import { ChatsCircleIcon } from '@phosphor-icons/react/dist/ssr'

/**
 * Friends-circle group chat: the setting is stored, but there is no messages table for it
 * yet, so this says so plainly instead of showing a chat.
 */
export function GroupChatNotice({ enabled }: { enabled: boolean }) {
  const t = useTranslations('circles')
  return (
    <div className="flex items-start gap-3 rounded-xl border border-line p-4 text-start">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-tint text-ink">
        <ChatsCircleIcon aria-hidden="true" className="size-6" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-name font-semibold text-ink">
          {enabled ? t('detail.groupChat.title') : t('detail.groupChat.offTitle')}
          {enabled && (
            <span className="inline-flex h-5 items-center rounded-full bg-gold px-2 text-[11px] font-semibold text-brand-navy">
              {t('features.nextUpdate')}
            </span>
          )}
        </p>
        <p className="mt-0.5 text-small text-ink-2">
          {enabled ? t('detail.groupChat.body') : t('detail.groupChat.offBody')}
        </p>
      </div>
    </div>
  )
}
