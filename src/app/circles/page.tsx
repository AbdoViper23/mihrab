import Link from 'next/link'
import { getLocale, getTranslations } from 'next-intl/server'
import {
  BookOpenTextIcon,
  CaretRightIcon,
  ChatsCircleIcon,
  PlusIcon,
  SignInIcon,
  UsersThreeIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react/dist/ssr'
import { createClient, isSupabaseConfigured, getSessionUser } from '@/lib/supabase/server'
import { getMyCircles, type MyChildCircleItem, type MyCircleItem } from '@/core/circles'
import { listConversations } from '@/core/chat-inbox'
import { ConversationRow } from '@/features/chat/components/conversation-row'
import { formatSurahRange } from '@/core/progress'
import { PageHeader, headerIconButton } from '@/components/shell/page-header'
import { EmptyState } from '@/components/social/empty-state'
import { Button } from '@/components/ui/button'
import {
  CircleAvatar,
  CircleColumn,
  FEATURE_ICON,
  MetaChip,
  SectionHeading,
  TypeChip,
} from '@/features/circles/components/circle-ui'
import { enabledFeatures } from '@/features/circles/settings'

export default async function CirclesPage() {
  const t = await getTranslations('circles')
  const tChat = await getTranslations('chat.inbox')
  const locale = await getLocale()

  if (!isSupabaseConfigured()) {
    return (
      <>
        <PageHeader title={t('list.title')} />
        <EmptyState
          icon={WarningCircleIcon}
          title={t('notConfigured.title')}
          body={t('notConfigured.description')}
        />
      </>
    )
  }

  const user = await getSessionUser()

  if (!user) {
    return (
      <>
        <PageHeader title={t('list.title')} />
        <CircleColumn>
          <EmptyState
            icon={UsersThreeIcon}
            title={t('list.signInTitle')}
            body={t('list.signInDescription')}
            action={
              <Button asChild>
                <Link href="/login?next=/circles">
                  <SignInIcon className="rtl:-scale-x-100" />
                  {t('list.signInButton')}
                </Link>
              </Button>
            }
            className="py-16"
          />
        </CircleColumn>
      </>
    )
  }

  const supabase = await createClient()
  const mine = await getMyCircles(supabase, user.id)
  const { teaching, children, member } = mine
  const isEmpty = teaching.length === 0 && children.length === 0 && member.length === 0
  const conversations = isEmpty ? [] : await listConversations(supabase, user.id, mine)
  const totalUnread = conversations.reduce((sum, c) => sum + c.unread, 0)

  const circleCard = (item: MyCircleItem) => {
    const features = enabledFeatures(item.circle.type, item.circle.settings)
    return (
      <li key={item.circle.id}>
        <Link
          href={`/circles/${item.circle.id}`}
          aria-label={t('list.openCircle', { name: item.circle.name })}
          className="group flex flex-col gap-3 rounded-xl border border-line p-4 transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <div className="flex items-center gap-3">
            <CircleAvatar name={item.circle.name} size={52} />
            <div className="min-w-0 flex-1 text-start">
              <p className="text-heading font-semibold leading-snug text-ink">
                <bdi>{item.circle.name}</bdi>
              </p>
              {item.mosqueName && (
                <p className="truncate text-meta text-ink-2">{item.mosqueName}</p>
              )}
            </div>
            <CaretRightIcon
              aria-hidden="true"
              className="size-5 shrink-0 text-ink-2 rtl:-scale-x-100"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <TypeChip type={item.circle.type} label={t(`typesShort.${item.circle.type}`)} />
            <MetaChip>{t(`roles.${item.role}`)}</MetaChip>
            {features.length > 0 && (
              <span className="ms-auto flex items-center gap-2 text-ink-2">
                {features.map((f) => {
                  const Icon = FEATURE_ICON[f]
                  return (
                    <Icon
                      key={f}
                      aria-label={t(`features.${f}`)}
                      role="img"
                      className="size-[18px]"
                    />
                  )
                })}
              </span>
            )}
          </div>
          {item.circle.description && (
            <p dir="auto" className="line-clamp-2 text-start text-small text-ink-2">
              {item.circle.description}
            </p>
          )}
        </Link>
      </li>
    )
  }

  const childCard = (child: MyChildCircleItem) => {
    const base = `/circles/${child.circleId}/students/${child.studentId}`
    return (
      <li key={child.studentId} className="flex flex-col gap-3 rounded-xl border border-line p-4">
        <Link href={base} className="group flex items-center gap-3">
          <CircleAvatar name={child.studentName} size={52} ring="fresh" />
          <div className="min-w-0 flex-1 text-start">
            <p className="text-heading font-semibold text-ink group-hover:underline">
              {child.studentName}
            </p>
            <p className="text-meta text-ink-2">
              {t('list.childInCircle', { circle: child.circleName })}
              {child.mosqueName ? ` · ${child.mosqueName}` : ''}
            </p>
          </div>
          <CaretRightIcon aria-hidden="true" className="size-5 shrink-0 text-ink-2 rtl:-scale-x-100" />
        </Link>
        <p className="flex items-center gap-2 text-start text-small text-ink">
          <BookOpenTextIcon aria-hidden="true" className="size-[18px] shrink-0 text-ink-2" />
          {child.lastProgress
            ? t('list.lastProgress', { range: formatSurahRange(child.lastProgress, locale) })
            : t('list.noProgressYet')}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Button asChild variant="secondary">
            <Link href={base}>
              <BookOpenTextIcon />
              {t('list.openChild')}
            </Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href={`${base}/chat`}>
              <ChatsCircleIcon weight={child.unreadMessages > 0 ? 'fill' : 'regular'} />
              {t('detail.tabs.chat')}
              {child.unreadMessages > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1.5 text-[11px] font-semibold tabular-nums text-brand-navy">
                  {child.unreadMessages}
                  <span className="sr-only">{t('list.unreadMessages', { count: child.unreadMessages })}</span>
                </span>
              )}
            </Link>
          </Button>
        </div>
      </li>
    )
  }

  const newCircleCta = (
    <div className="px-4 pt-4">
      <Link
        href="/circles/new"
        className="flex items-center gap-3 rounded-xl bg-ink p-4 text-on-ink transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-gold text-brand-navy">
          <PlusIcon weight="bold" aria-hidden="true" className="size-6" />
        </span>
        <span className="min-w-0 flex-1 text-start">
          <span className="block text-heading font-semibold">{t('list.newCircleTitle')}</span>
          <span className="block text-small text-white/75">{t('list.newCircleBody')}</span>
        </span>
        <CaretRightIcon aria-hidden="true" className="size-5 shrink-0 rtl:-scale-x-100" />
      </Link>
    </div>
  )

  return (
    <>
      <PageHeader
        title={t('list.title')}
        end={
          <Link href="/circles/new" aria-label={t('createCircle')} className={headerIconButton}>
            <PlusIcon />
          </Link>
        }
      />
      <CircleColumn className="pb-6">
        {conversations.length > 0 && (
          <section aria-labelledby="circles-messages" className="pt-1">
            <SectionHeading
              id="circles-messages"
              aside={
                totalUnread > 0 && (
                  <span className="inline-flex h-6 items-center rounded-full bg-gold px-2.5 text-[12px] font-bold tabular-nums text-brand-navy">
                    {tChat('unread', { count: totalUnread })}
                  </span>
                )
              }
            >
              {tChat('title')}
            </SectionHeading>
            <ul className="divide-y divide-line/70">
              {conversations.map((c) => (
                <ConversationRow key={`${c.kind}-${c.threadId}`} conversation={c} />
              ))}
            </ul>
          </section>
        )}

        {isEmpty ? (
          <>
            {newCircleCta}
            <EmptyState
              icon={UsersThreeIcon}
              title={t('list.emptyTitle')}
              body={t('list.emptyDescription')}
              className="py-14"
            />
          </>
        ) : (
          <>
            {children.length > 0 && (
              <section aria-labelledby="circles-children">
                <SectionHeading id="circles-children">{t('list.groups.children')}</SectionHeading>
                <ul className="flex flex-col gap-3 px-4">{children.map(childCard)}</ul>
              </section>
            )}
            {teaching.length > 0 && (
              <section aria-labelledby="circles-teaching">
                <SectionHeading id="circles-teaching">{t('list.groups.teaching')}</SectionHeading>
                <ul className="grid grid-cols-1 gap-3 px-4">{teaching.map(circleCard)}</ul>
              </section>
            )}
            {member.length > 0 && (
              <section aria-labelledby="circles-member">
                <SectionHeading id="circles-member">{t('list.groups.member')}</SectionHeading>
                <ul className="grid grid-cols-1 gap-3 px-4">{member.map(circleCard)}</ul>
              </section>
            )}
            <div className="pt-6">{newCircleCta}</div>
          </>
        )}
      </CircleColumn>
    </>
  )
}
