import { useTranslations } from 'next-intl'
import type { CircleTeacher } from '@/core/circles'
import { CircleAvatar, MetaChip } from './circle-ui'

/** Rows of circle members (avatar, name, role). Server or client. */
export function MemberList({
  members,
  currentUserId,
}: {
  members: CircleTeacher[]
  currentUserId: string
}) {
  const t = useTranslations('circles')
  return (
    <ul>
      {members.map((m) => (
        <li key={m.user_id} className="flex min-h-14 items-center gap-3 px-4 py-2">
          <CircleAvatar name={m.display_name} size={40} />
          <span className="min-w-0 flex-1 truncate text-start text-name font-semibold text-ink">
            {m.display_name}
            {m.user_id === currentUserId && (
              <span className="font-normal text-ink-2"> ({t('studentPage.you')})</span>
            )}
          </span>
          <MetaChip>{t(`roles.${m.role}`)}</MetaChip>
        </li>
      ))}
    </ul>
  )
}
