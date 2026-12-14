import Link from 'next/link'
import { getLocale, getTranslations } from 'next-intl/server'
import { CaretRightIcon, ChatsCircleIcon, PlusIcon } from '@phosphor-icons/react/dist/ssr'
import { createClient, isSupabaseConfigured, getSessionUser } from '@/lib/supabase/server'
import { getMyCircles } from '@/core/circles'
import { formatSurahRange } from '@/core/progress'
import { CircleAvatar, SectionHeading } from './circle-ui'

const row =
  'flex min-h-16 items-center gap-3 px-4 py-2 transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring'

/**
 * "My circles" section for /me (concept-final `screen=me` rows): children first, then
 * circles you teach, then circles you're in, and a "New circle" row.
 */
export async function MyCircles() {
  const t = await getTranslations('circles')

  if (!isSupabaseConfigured()) {
    return (
      <section>
        <SectionHeading>{t('myCirclesTitle')}</SectionHeading>
        <p className="px-4 text-start text-small text-ink-2">{t('notConfigured.description')}</p>
      </section>
    )
  }

  const user = await getSessionUser()
  if (!user) {
    return null
  }

  const [supabase, locale] = await Promise.all([createClient(), getLocale()])
  const { teaching, children, member } = await getMyCircles(supabase, user.id)
  const isEmpty = teaching.length === 0 && children.length === 0 && member.length === 0
  const chevron = <CaretRightIcon aria-hidden="true" className="size-5 shrink-0 text-ink-2 rtl:-scale-x-100" />

  return (
    <section aria-labelledby="me-circles">
      <SectionHeading
        id="me-circles"
        aside={
          !isEmpty && (
            <Link href="/circles" className="text-small font-medium text-ink hover:underline">
              {t('viewAll')}
            </Link>
          )
        }
      >
        {t('myCirclesTitle')}
      </SectionHeading>

      {isEmpty && <p className="px-4 pb-1 text-start text-small text-ink-2">{t('stubEmpty')}</p>}

      <ul>
        {children.map((child) => (
          <li key={`child-${child.studentId}`}>
            <Link href={`/circles/${child.circleId}/students/${child.studentId}`} className={row}>
              <CircleAvatar name={child.studentName} size={44} ring="fresh" />
              <span className="min-w-0 flex-1 text-start">
                <span className="flex items-center gap-1.5">
                  <span className="truncate text-name font-semibold text-ink">{child.studentName}</span>
                  {child.unreadMessages > 0 && (
                    <span className="inline-flex h-5 shrink-0 items-center gap-1 rounded-full bg-gold px-1.5 text-[11px] font-semibold text-brand-navy">
                      <ChatsCircleIcon weight="fill" aria-hidden="true" className="size-3" />
                      {child.unreadMessages}
                      <span className="sr-only">{t('list.unreadMessages', { count: child.unreadMessages })}</span>
                    </span>
                  )}
                </span>
                <span className="block truncate text-meta text-ink-2">
                  {child.lastProgress
                    ? t('list.lastProgress', { range: formatSurahRange(child.lastProgress, locale) })
                    : t('list.childInCircle', { circle: child.circleName })}
                </span>
              </span>
              {chevron}
            </Link>
          </li>
        ))}

        {[...teaching, ...member].map((item) => (
          <li key={`circle-${item.circle.id}`}>
            <Link href={`/circles/${item.circle.id}`} className={row}>
              <CircleAvatar name={item.circle.name} size={44} />
              <span className="min-w-0 flex-1 text-start">
                <span className="block truncate text-name font-semibold text-ink">{item.circle.name}</span>
                <span className="block truncate text-meta text-ink-2">
                  {t(`roles.${item.role}`)} · {t(`types.${item.circle.type}`)}
                </span>
              </span>
              {chevron}
            </Link>
          </li>
        ))}

        <li>
          <Link href="/circles/new" className={row}>
            <span className="grid size-11 shrink-0 place-items-center rounded-full border border-dashed border-seen text-ink">
              <PlusIcon aria-hidden="true" className="size-5" />
            </span>
            <span className="min-w-0 flex-1 text-start text-name font-semibold text-ink">
              {t('createCircle')}
            </span>
          </Link>
        </li>
      </ul>
    </section>
  )
}
