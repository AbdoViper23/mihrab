import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import {
  ClockCountdownIcon,
  LinkBreakIcon,
  LockSimpleIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react/dist/ssr'
import { createClient, isSupabaseConfigured, getSessionUser } from '@/lib/supabase/server'
import { getInvitePreview } from '@/core/circles'
import { PageHeader } from '@/components/shell/page-header'
import { EmptyState, type PhosphorIcon } from '@/components/social/empty-state'
import { Button } from '@/components/ui/button'
import { AcceptInviteButton } from '@/features/circles/components/join-circle-card'
import { CircleAvatar, MetaChip, TypeChip } from '@/features/circles/components/circle-ui'

export default async function JoinCirclePage({
  params,
}: {
  params: Promise<{ code: string }>
}) {
  const { code } = await params
  const t = await getTranslations('circles')

  const shell = (children: React.ReactNode) => (
    <>
      <PageHeader title={t('join.pageTitle')} />
      <div className="mx-auto flex w-full max-w-md flex-col px-4 py-8">{children}</div>
    </>
  )

  if (!isSupabaseConfigured()) {
    return shell(
      <EmptyState icon={WarningCircleIcon} title={t('notConfigured.title')} body={t('notConfigured.description')} />,
    )
  }

  const supabase = await createClient()
  const [preview, user] = await Promise.all([
    getInvitePreview(supabase, code).catch(() => null),
    getSessionUser(),
  ])

  const problem = (icon: PhosphorIcon, title: string, body: string) =>
    shell(
      <EmptyState
        icon={icon}
        title={title}
        body={body}
        action={
          <Button asChild variant="secondary">
            <Link href="/">{t('join.goHome')}</Link>
          </Button>
        }
      />,
    )

  if (!preview) {
    return problem(LinkBreakIcon, t('join.invalidTitle'), t('join.invalidDescription'))
  }
  if (preview.expired) {
    return problem(ClockCountdownIcon, t('join.expiredTitle'), t('join.expiredDescription'))
  }
  if (preview.used) {
    return problem(LinkBreakIcon, t('join.usedTitle'), t('join.usedDescription'))
  }

  const nextParam = encodeURIComponent(`/join/${code}`)

  return shell(
    <div className="flex flex-col items-center rounded-2xl border border-line px-6 pb-6 pt-8 text-center">
      <CircleAvatar name={preview.circle_name} size={88} ring="fresh" />
      <p className="mt-5 text-small text-ink-2">{t('join.title')}</p>
      <h2 className="mt-1 text-title font-semibold leading-tight text-ink">
        <bdi>{preview.circle_name}</bdi>
      </h2>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
        <TypeChip type={preview.circle_type} label={t(`types.${preview.circle_type}`)} />
        <MetaChip>{t('join.asRole', { role: t(`roles.${preview.role}`) })}</MetaChip>
      </div>
      {preview.student_name && (
        <p className="mt-3 text-name font-semibold text-ink">
          {t('join.forChild', { student: preview.student_name })}
        </p>
      )}

      <div className="mt-6 flex w-full flex-col gap-2">
        {user ? (
          <AcceptInviteButton code={code} />
        ) : (
          <>
            <p className="pb-1 text-small text-ink-2">{t('join.signInPrompt')}</p>
            <Button asChild size="lg" className="w-full">
              <Link href={`/login?next=${nextParam}`}>{t('join.signInButton')}</Link>
            </Button>
            <Button asChild variant="secondary" size="lg" className="w-full">
              <Link href={`/signup?next=${nextParam}`}>{t('join.signUpButton')}</Link>
            </Button>
          </>
        )}
      </div>
      <p className="mt-5 text-meta text-ink-2">
        <LockSimpleIcon aria-hidden="true" className="me-1 inline size-3.5 align-[-2px]" />
        {t('list.signInDescription')}
      </p>
    </div>,
  )
}
